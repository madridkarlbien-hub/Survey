# Author: Karl Bien Madrid
class_name ChoiceCard
extends Button
## A big illustrated card for boons, upgrades and anting-anting: a medallion
## icon, the name, a tag line (deity / rarity) and the description, inside a
## lacquered frame with gold corner curls. Deals itself in, lifts on hover.

const SIZE := Vector2(250, 340)
const INK := Color(0.07, 0.05, 0.09)

var accent := Color(1, 0.85, 0.45)
var icon_name := "star"
var title := ""
var tag := ""
var body := ""
## 0 Common, 1 Rare, 2 Epic, 3 Duo / Legendary: more ornament and glow.
var tier := 0
## Optional: a character portrait drawn in place of the medallion icon.
var portrait: Texture2D
var card_size := SIZE
var locked := false
## Optional frame color (card rarity); transparent = use the accent color.
var frame := Color(0, 0, 0, 0)
## Optional key shown in the top-left corner ("1".."5").
var hotkey := ""
## Optional rarity ribbon on the top edge ("Rare", "Epic", "Evolution").
var ribbon := ""

var _hover := 0.0
var _time := 0.0
var _title_font: Font = preload("res://fonts/AlegreyaSC-Bold.ttf")
var _body_font: Font = preload("res://fonts/AlegreyaSans-Regular.ttf")
var _tag_font: Font = preload("res://fonts/AlegreyaSans-Bold.ttf")


func setup(new_title: String, new_tag: String, new_body: String, new_icon: String, color: Color, new_tier := 0) -> ChoiceCard:
	title = new_title
	tag = new_tag
	body = new_body
	icon_name = new_icon
	accent = color
	tier = new_tier
	custom_minimum_size = card_size
	flat = true
	text = ""
	focus_mode = Control.FOCUS_ALL
	for state in ["normal", "hover", "pressed", "focus", "disabled", "hover_pressed"]:
		add_theme_stylebox_override(state, StyleBoxEmpty.new())
	return self


## Fly in from below, one after another.
func deal(delay: float) -> void:
	pivot_offset = card_size / 2.0
	modulate.a = 0.0
	scale = Vector2(0.8, 0.8)
	var tween := create_tween().set_parallel(true).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tween.tween_property(self, "modulate:a", 1.0, 0.2).set_delay(delay)
	tween.tween_property(self, "scale", Vector2.ONE, 0.35).set_delay(delay)


func _process(delta: float) -> void:
	_time += delta
	var target := 1.0 if (is_hovered() or has_focus()) and not disabled else 0.0
	_hover = move_toward(_hover, target, delta * 6.0)
	queue_redraw()


func _draw() -> void:
	var lift := -10.0 * _hover
	var rect := Rect2(Vector2(0, lift), card_size)
	var glow := 0.25 * tier + 0.6 * _hover
	var edge := frame if frame.a > 0.0 else accent
	if glow > 0.0:
		for i in 4:
			var grow := 4.0 + i * 5.0
			_rounded(rect.grow(grow), Color(edge, glow * (0.16 - i * 0.035)))
	# Body: a dark vertical gradient tinted by the accent color.
	var top := accent.darkened(0.72).lerp(INK, 0.25)
	var bottom := INK
	var shape := _rounded_points(rect, 14.0)
	var colors := PackedColorArray()
	for p in shape:
		colors.append(top.lerp(bottom, clampf((p.y - rect.position.y) / rect.size.y, 0.0, 1.0)))
	draw_polygon(shape, colors)
	# Header band behind the medallion, with a faint sunburst.
	var center := rect.position + Vector2(card_size.x / 2.0, 74 if portrait else 92)
	for i in 16:
		var a := TAU * i / 16.0 + _time * (0.15 + 0.1 * tier)
		draw_line(center, center + Vector2(cos(a), sin(a)) * 110.0, Color(accent, 0.05 + 0.03 * tier), 6.0)
	# Frame: outer border, inner line, corner curls.
	var border := edge.lerp(Color.WHITE, 0.25 * _hover)
	draw_polyline(_closed(shape), border, 2.5 + tier * 0.5, true)
	draw_polyline(_closed(_rounded_points(rect.grow(-8.0), 9.0)), Color(border, 0.35), 1.2, true)
	for corner in [Vector2(0, 0), Vector2(1, 0), Vector2(0, 1), Vector2(1, 1)]:
		_curl(rect.position + Vector2(14 + corner.x * (card_size.x - 28), 14 + corner.y * (card_size.y - 28)), corner, border)
	# A small diamond on the top and bottom edges.
	for y in [rect.position.y, rect.end.y]:
		var d := Vector2(rect.position.x + card_size.x / 2.0, y)
		draw_colored_polygon(PackedVector2Array([d + Vector2(0, -7), d + Vector2(7, 0), d + Vector2(0, 7), d + Vector2(-7, 0)]), border)
	if portrait:
		var room := minf(card_size.x - 50.0, 120.0)
		var scale_to := room / maxf(portrait.get_width(), portrait.get_height())
		var tex_size := Vector2(portrait.get_width(), portrait.get_height()) * scale_to * (1.0 + 0.05 * _hover)
		draw_circle(center, room * 0.48, Color(accent, 0.1))
		draw_texture_rect(portrait, Rect2(center - tex_size / 2.0 + Vector2(0, -4), tex_size), false,
				Color(0.15, 0.13, 0.2) if locked else Color.WHITE)
		if locked:
			Icons.medallion(self, "question", center + Vector2(0, 10), 20.0, accent, 0.4)
	else:
		Icons.medallion(self, icon_name, center, 52.0 + 3.0 * _hover, accent, 0.6 + _hover)
	# Text.
	var width := card_size.x - 32.0
	var y := center.y + (72.0 if portrait else 80.0)
	draw_multiline_string(_title_font, Vector2(rect.position.x + 16, y), title, HORIZONTAL_ALIGNMENT_CENTER, width, 23, 2, Color(1, 0.95, 0.85))
	y += 26.0 * _lines(_title_font, title, width, 23, 2) + 4.0
	if tag != "":
		var upper := tag.to_upper()
		var tag_size := 16
		while tag_size > 13 and _tag_font.get_string_size(upper, HORIZONTAL_ALIGNMENT_LEFT, -1, tag_size).x > width + 8:
			tag_size -= 1
		draw_string(_tag_font, Vector2(rect.position.x + 12, y + 2), upper, HORIZONTAL_ALIGNMENT_CENTER, width + 8, tag_size, accent.lerp(Color.WHITE, 0.3))
		y += 12.0
	var sep := rect.position.x + card_size.x / 2.0
	draw_line(Vector2(sep - 40, y), Vector2(sep + 40, y), Color(accent, 0.5), 1.0)
	y += 24.0
	# Body text: numbers (+15%, x3, Lv 5) picked out in gold.
	UI3D.rich(self, _body_font, Vector2(rect.position.x + 16, y), body, width, 17, Color(0.9, 0.87, 0.82), Color(1.0, 0.84, 0.42), HORIZONTAL_ALIGNMENT_CENTER, 6)
	if ribbon != "":
		var rw := _tag_font.get_string_size(ribbon.to_upper(), HORIZONTAL_ALIGNMENT_LEFT, -1, 16).x + 28.0
		var rr := Rect2(rect.position.x + (card_size.x - rw) / 2.0, rect.position.y - 12, rw, 24)
		draw_rect(rr, edge.darkened(0.55))
		draw_rect(rr, edge, false, 1.5)
		draw_string(_tag_font, rr.position + Vector2(0, 18), ribbon.to_upper(), HORIZONTAL_ALIGNMENT_CENTER, rw, 16, edge.lerp(Color.WHITE, 0.55))
	if hotkey != "" and not disabled and not Gamepad3D.using_pad: # no number keys on a gamepad
		var kr := Rect2(rect.position + Vector2(12, 12), Vector2(28, 28))
		draw_rect(kr, Color(0.1, 0.07, 0.1, 0.9))
		draw_rect(kr, Color(border, 0.9), false, 1.2)
		draw_string(_tag_font, kr.position + Vector2(0, 21), hotkey, HORIZONTAL_ALIGNMENT_CENTER, kr.size.x, 18, Color(1, 0.95, 0.85))
	elif Gamepad3D.using_pad and has_focus() and not disabled: # the selected card: press A
		Gamepad3D.draw_glyph(self, rect.position + Vector2(12, 36), "A", 18)
	if disabled:
		draw_polygon(shape, PackedColorArray([Color(0, 0, 0, 0.55)]))


func _lines(font: Font, text_value: String, width: float, size: int, max_lines: int) -> int:
	var count := font.get_multiline_string_size(text_value, HORIZONTAL_ALIGNMENT_CENTER, width, size, max_lines).y / font.get_height(size)
	return maxi(1, int(round(count)))


func _curl(at: Vector2, corner: Vector2, color: Color) -> void:
	# An okir-like spiral curl facing into the card.
	var sx := 1.0 if corner.x == 0 else -1.0
	var sy := 1.0 if corner.y == 0 else -1.0
	var pts := PackedVector2Array()
	for i in 15:
		var t := i / 14.0
		var a := t * TAU * 0.85
		var r := 11.0 * (1.0 - t * 0.75)
		pts.append(at + Vector2(cos(a + PI) * r * sx + 6 * sx, sin(a + PI) * r * sy + 6 * sy))
	draw_polyline(pts, color, 1.6, true)
	draw_line(at + Vector2(-4 * sx, 18 * sy), at + Vector2(-4 * sx, 40 * sy), Color(color, 0.6), 1.2)
	draw_line(at + Vector2(18 * sx, -4 * sy), at + Vector2(40 * sx, -4 * sy), Color(color, 0.6), 1.2)


func _rounded(rect: Rect2, color: Color) -> void:
	draw_colored_polygon(_rounded_points(rect, 18.0), color)


static func _rounded_points(rect: Rect2, radius: float) -> PackedVector2Array:
	var pts := PackedVector2Array()
	var corners := [rect.position + Vector2(radius, radius), Vector2(rect.end.x - radius, rect.position.y + radius),
			rect.end - Vector2(radius, radius), Vector2(rect.position.x + radius, rect.end.y - radius)]
	for c in 4:
		for i in 7:
			var a := PI + c * PI / 2.0 + i / 6.0 * PI / 2.0
			pts.append(corners[c] + Vector2(cos(a), sin(a)) * radius)
	return pts


static func _closed(points: PackedVector2Array) -> PackedVector2Array:
	var copy := points.duplicate()
	copy.append(points[0])
	return copy

# Author: Karl Bien Madrid
class_name StoryCard3D
extends CanvasLayer
## Short story cards over the 3D run, drawn in code in the lacquer-and-gold
## look: a boss name card with its taunt, a boss's line at the phase change,
## and the act card with its one-line legend. They never pause the game and
## take no input: each fades in, holds, fades out and frees itself.
## Text comes from Lore3D; use the static helpers (Lore3D calls them).

var mode := "boss" # boss, quote, act
var title := ""
var subtitle := ""
var line := ""
var color := Color(1.0, 0.4, 0.4)
var duration := 4.2
var _t := 0.0
var _page: Control


static func boss(room: Node, name: String, epithet: String, taunt: String, tint: Color) -> StoryCard3D:
	return _make(room, "boss", name, epithet, taunt, tint, 4.6)


static func quote(room: Node, name: String, text: String, tint: Color) -> StoryCard3D:
	return _make(room, "quote", name, "", text, tint, 3.2)


static func act(room: Node, header: String, act_name: String, legend: String) -> StoryCard3D:
	return _make(room, "act", act_name, header, legend, UI3D.GOLD_HI, 5.2)


static func _make(room: Node, kind: String, t: String, sub: String, text: String, tint: Color, seconds: float) -> StoryCard3D:
	# One card of a kind at a time.
	for child in room.get_children():
		if child is StoryCard3D and (child as StoryCard3D).mode == kind:
			child.queue_free()
	var card := StoryCard3D.new()
	card.mode = kind
	card.title = t
	card.subtitle = sub
	card.line = text
	card.color = tint
	card.duration = seconds
	room.add_child(card)
	return card


func _ready() -> void:
	layer = 6
	_page = Control.new()
	_page.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_page.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_page.draw.connect(_draw_card)
	add_child(_page)


func _process(delta: float) -> void:
	_t += delta
	if _t >= duration:
		queue_free()
		return
	_page.queue_redraw()


## 0..1 visibility: quick fade in, hold, slower fade out.
func alpha() -> float:
	return clampf(minf(_t / 0.35, (duration - _t) / 0.7), 0.0, 1.0)


func _draw_card() -> void:
	var view := _page.size
	var a := alpha()
	var ease_in := 1.0 - pow(1.0 - clampf(_t / 0.6, 0.0, 1.0), 3.0)
	match mode:
		"boss":
			var cy := view.y * 0.27
			_band(Rect2(0, cy - 78, view.x, 170), a)
			var slide := (1.0 - ease_in) * 60.0
			_text(UI3D.BOLD_FONT, subtitle.to_upper(), Vector2(-slide, cy - 40), view.x, 17, Color(color.lerp(UI3D.CREAM, 0.4), a), 4)
			_text(UI3D.TITLE_FONT, title, Vector2(slide, cy + 8), view.x, 46, Color(color.lerp(UI3D.GOLD_HI, 0.35), a), 8)
			_rule(Vector2(view.x / 2.0, cy + 26), 240.0 * ease_in, Color(color, a))
			_wrapped("\u201c" + line + "\u201d", Vector2(view.x / 2.0 - 380, cy + 56), 760.0, 21, Color(UI3D.CREAM, a))
		"quote":
			var cy := view.y * 0.29
			_band(Rect2(0, cy - 34, view.x, 84), a * 0.9)
			_text(UI3D.BOLD_FONT, title.to_upper(), Vector2(0, cy - 8), view.x, 16, Color(color.lerp(UI3D.CREAM, 0.3), a), 4)
			_wrapped("\u201c" + line + "\u201d", Vector2(view.x / 2.0 - 390, cy + 18), 780.0, 21, Color(UI3D.CREAM, a))
		"act":
			var cy := view.y * 0.36
			_band(Rect2(0, cy - 84, view.x, 190), a)
			_text(UI3D.BOLD_FONT, subtitle.to_upper(), Vector2(0, cy - 46), view.x, 17, Color(UI3D.GOLD, a), 4)
			_text(UI3D.TITLE_FONT, title, Vector2(0, cy + 6), view.x, 50, Color(UI3D.GOLD_HI, a), 8)
			_rule(Vector2(view.x / 2.0, cy + 26), 260.0 * ease_in, Color(UI3D.GOLD, a))
			_wrapped(line, Vector2(view.x / 2.0 - 360, cy + 58), 720.0, 21, Color(UI3D.CREAM, a * clampf((_t - 0.4) / 0.5, 0.0, 1.0)))


## A dark lacquer band that fades out toward both sides, with thin gold edges.
func _band(rect: Rect2, a: float) -> void:
	var ink := Color(0.04, 0.02, 0.06, 0.82 * a)
	var clear := Color(ink, 0.0)
	var mid := rect.size.x / 2.0
	var x0 := rect.position.x
	for side: float in [-1.0, 1.0]:
		var inner_x := x0 + mid + side * mid * 0.25
		var outer_x := x0 + mid + side * mid
		_page.draw_polygon(PackedVector2Array([Vector2(inner_x, rect.position.y), Vector2(outer_x, rect.position.y),
			Vector2(outer_x, rect.end.y), Vector2(inner_x, rect.end.y)]), PackedColorArray([ink, clear, clear, ink]))
	_page.draw_rect(Rect2(x0 + mid * 0.75, rect.position.y, mid * 0.5, rect.size.y), ink)
	for y: float in [rect.position.y, rect.end.y]:
		var gold := Color(UI3D.GOLD, 0.55 * a)
		_page.draw_polyline_colors(PackedVector2Array([Vector2(x0 + mid * 0.3, y), Vector2(x0 + mid, y), Vector2(x0 + mid * 1.7, y)]),
			PackedColorArray([Color(gold, 0.0), gold, Color(gold, 0.0)]), 1.2)


## A gold rule with a diamond in the middle and at both ends.
func _rule(center: Vector2, half: float, tint: Color) -> void:
	if half < 2.0:
		return
	_page.draw_line(center - Vector2(half, 0), center + Vector2(half, 0), tint, 1.5)
	for c: Vector2 in [center, center - Vector2(half, 0), center + Vector2(half, 0)]:
		var s := 6.0 if c == center else 3.5
		_page.draw_colored_polygon(PackedVector2Array([c + Vector2(0, -s), c + Vector2(s, 0), c + Vector2(0, s), c + Vector2(-s, 0)]), tint)


func _text(font: Font, text: String, at: Vector2, width: float, size: int, tint: Color, outline: int) -> void:
	_page.draw_string_outline(font, at, text, HORIZONTAL_ALIGNMENT_CENTER, width, size, outline, Color(0.02, 0.01, 0.04, tint.a))
	_page.draw_string(font, at, text, HORIZONTAL_ALIGNMENT_CENTER, width, size, tint)


func _wrapped(text: String, at: Vector2, width: float, size: int, tint: Color) -> void:
	var lines := UI3D.wrap_lines(UI3D.BODY_FONT, text, width, size)
	var y := at.y
	for words: PackedStringArray in lines:
		_text(UI3D.BODY_FONT, " ".join(words), Vector2(at.x, y), width, size, tint, 5)
		y += UI3D.BODY_FONT.get_height(size) + 2.0

# Author: Karl Bien Madrid
class_name Dialogue3D
extends CanvasLayer
## The gods talking in Kaluwalhatian (the hub): walk to a deity statue and
## press E, or open Bathala's shrine when he has something new to say.
## A portrait dialogue box drawn in code (lacquer and gold, the speaker's
## medallion), with the words typed out. E, Space, Enter or a click shows the
## whole line, then closes. A gold "!" floats over every god with a new line.
## After a win, the hub opens with the ending card (moons returned so far).
## Lines and story state: Lore3D.

signal closed

const TYPE_SPEED := 70.0 # characters per second
const MARKERS := {
	"apolaki": Vector3(-11.4, 4.9, -0.6), "mayari": Vector3(11.4, 4.9, -0.6),
	"anitun": Vector3(-4.9, 5.0, -10.7), "amanikable": Vector3(4.9, 4.9, -10.7),
	"bathala": Vector3(-7.6, 4.2, -5.2),
}

var speaker := ""
var text := ""
var mode := "talk" # talk or ending
var ending: Dictionary = {}
var win_number := 0
var _t := 0.0
var _after := Callable()
var _page: Control
var _markers := {} # speaker -> Label3D


func _ready() -> void:
	layer = 20
	process_mode = Node.PROCESS_MODE_ALWAYS
	_page = Control.new()
	_page.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_page.mouse_filter = Control.MOUSE_FILTER_STOP
	_page.draw.connect(_draw_page)
	_page.gui_input.connect(_on_gui_input)
	add_child(_page)
	visible = false
	Lore3D.spoken_this_visit = {}


func is_open() -> bool:
	return visible


## Hub setup: the "!" markers, and the ending card after a win.
func attach(hub: Node3D) -> void:
	for id in MARKERS:
		var mark := Label3D.new()
		mark.text = "!"
		mark.font = UI3D.TITLE_FONT
		mark.font_size = 96
		mark.pixel_size = 0.006
		mark.outline_size = 14
		mark.outline_modulate = Color(0.05, 0.03, 0.08)
		mark.modulate = Lore3D.speaker_color(id).lerp(UI3D.GOLD_HI, 0.5)
		mark.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		mark.no_depth_test = true
		mark.position = MARKERS[id]
		hub.add_child(mark)
		_markers[id] = mark
	refresh_markers()
	var s := Lore3D.story()
	if bool(s["pending_ending"]):
		s["pending_ending"] = false
		SaveData.save_game()
		show_ending(int(SaveData.records.get("wins", 1)))


func refresh_markers() -> void:
	for id in _markers:
		(_markers[id] as Label3D).visible = Lore3D.has_fresh(id)


## Talk to a god: their best new line, or an idle one.
func speak(id: String, after := Callable()) -> void:
	var line := Lore3D.speak(id)
	if line == "":
		if after.is_valid():
			after.call()
		return
	_open_talk(id, line, after)


## Speak only if this god has a new line; returns true if the box opened
## (`after` runs when it closes).
func speak_first(id: String, after: Callable) -> bool:
	if not Lore3D.has_fresh(id):
		return false
	speak(id, after)
	return true


func _open_talk(id: String, line: String, after: Callable) -> void:
	mode = "talk"
	speaker = id
	text = line
	_after = after
	_open()
	Fx.play("hover", 0.08, -4.0)


func show_ending(wins: int) -> void:
	mode = "ending"
	win_number = maxi(1, wins)
	ending = Lore3D.ending(win_number)
	_after = Callable()
	_open()
	Fx.play("victory")


func _open() -> void:
	_t = 0.0
	visible = true
	get_tree().paused = true
	_page.queue_redraw()


func fully_shown() -> bool:
	if mode == "ending":
		return _t >= 0.6 + 0.7 * (ending["lines"] as Array).size()
	return _t * TYPE_SPEED >= text.length()


## Show the rest of the line, or close if it is all shown.
func advance() -> void:
	if not fully_shown():
		_t = 999.0
		_page.queue_redraw()
		return
	close()


func close() -> void:
	if not visible:
		return
	visible = false
	get_tree().paused = false
	refresh_markers()
	closed.emit()
	var after := _after
	_after = Callable()
	if after.is_valid():
		after.call()


func _process(delta: float) -> void:
	for id in _markers:
		var mark: Label3D = _markers[id]
		mark.position.y = MARKERS[id].y + sin(Time.get_ticks_msec() / 400.0 + mark.position.x) * 0.12
	if visible:
		_t += delta
		_page.queue_redraw()


func _unhandled_input(event: InputEvent) -> void:
	if not visible:
		return
	# Back first: gamepad B is both "dash" and "ui_cancel", and B closes.
	if event.is_action_pressed("pause") or event.is_action_pressed("ui_cancel"):
		get_viewport().set_input_as_handled()
		if event is InputEventJoypadButton: # B is also "dash"
			close.call_deferred()
		else:
			close()
	elif event.is_action_pressed("interact") or event.is_action_pressed("ui_accept") or event.is_action_pressed("dash"):
		get_viewport().set_input_as_handled()
		advance()


func _on_gui_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		advance()


# --- Drawing ----------------------------------------------------------------------

func _draw_page() -> void:
	if mode == "ending":
		_draw_ending()
	else:
		_draw_talk()


func _draw_talk() -> void:
	var view := _page.size
	var tint := Lore3D.speaker_color(speaker)
	var info: Dictionary = Lore3D.SPEAKERS.get(speaker, {})
	# Soft dark wash rising from the bottom so the box reads over the scene.
	var wash := Color(0.02, 0.01, 0.04, 0.6)
	_page.draw_polygon(PackedVector2Array([Vector2(0, view.y - 330), Vector2(view.x, view.y - 330), Vector2(view.x, view.y), Vector2(0, view.y)]),
		PackedColorArray([Color(wash, 0.0), Color(wash, 0.0), wash, wash]))
	var box := Rect2((view.x - 900.0) / 2.0 + 30.0, view.y - 238.0, 900.0, 150.0)
	var rise := (1.0 - clampf(_t / 0.18, 0.0, 1.0)) * 18.0
	box.position.y += rise
	UI3D.panel(_page, box, tint.lerp(UI3D.GOLD, 0.5), Color(0.05, 0.03, 0.08, 0.985))
	# Portrait: the god's medallion inside a ring of gold diamonds (okir-like).
	var center := Vector2(box.position.x + 4.0, box.position.y + box.size.y / 2.0)
	_page.draw_circle(center, 84.0, Color(0.03, 0.02, 0.05, 0.95))
	for i in 20:
		var ang := TAU * i / 20.0 + _t * 0.15
		var p := center + Vector2(cos(ang), sin(ang)) * 74.0
		var s := 4.0 if i % 2 == 0 else 2.4
		_page.draw_colored_polygon(PackedVector2Array([p + Vector2(0, -s), p + Vector2(s, 0), p + Vector2(0, s), p + Vector2(-s, 0)]), Color(UI3D.GOLD, 0.9))
	_page.draw_arc(center, 82.0, 0.0, TAU, 64, Color(tint, 0.9), 2.0)
	_page.draw_arc(center, 66.0, 0.0, TAU, 64, Color(UI3D.GOLD, 0.35), 1.0)
	Icons.medallion(_page, info.get("icon", "sun"), center, 58.0, tint, 0.8)
	# Name plate above the box.
	var name: String = info.get("name", speaker)
	var tx := box.position.x + 104.0
	var name_w := UI3D.TITLE_FONT.get_string_size(name, HORIZONTAL_ALIGNMENT_LEFT, -1, 28).x
	var plate := Rect2(tx - 14.0, box.position.y - 22.0, name_w + 28.0, 40.0)
	UI3D.panel(_page, plate, tint, Color(0.08, 0.05, 0.1, 0.98))
	_page.draw_string(UI3D.TITLE_FONT, plate.position + Vector2(14, 29), name, HORIZONTAL_ALIGNMENT_LEFT, -1, 28, tint.lerp(UI3D.CREAM, 0.35))
	_page.draw_string(UI3D.BODY_FONT, Vector2(plate.end.x + 14.0, box.position.y + 19.0), str(info.get("title", "")), HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color(tint.lerp(UI3D.MUTED, 0.5), 0.95))
	# The words, typed out.
	var shown := int(_t * TYPE_SPEED)
	var size := 23
	var width := box.end.x - tx - 30.0
	var y := box.position.y + 56.0
	var lines := UI3D.wrap_lines(UI3D.BODY_FONT, text, width, size)
	for words: PackedStringArray in lines:
		var line := " ".join(words)
		if shown <= 0:
			break
		var part := line.substr(0, shown)
		_page.draw_string(UI3D.BODY_FONT, Vector2(tx, y), part, HORIZONTAL_ALIGNMENT_LEFT, -1, size, UI3D.CREAM)
		shown -= line.length() + 1
		y += UI3D.BODY_FONT.get_height(size) + 3.0
	# Continue hint.
	if fully_shown():
		var hint := "continue"
		var hw := UI3D.BODY_FONT.get_string_size(hint, HORIZONTAL_ALIGNMENT_LEFT, -1, 16).x
		var hx := box.end.x - hw - 18.0
		var hy := box.end.y - 14.0
		var blink := 0.6 + 0.4 * sin(_t * 4.0)
		_page.draw_string(UI3D.BODY_FONT, Vector2(hx, hy), hint, HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color(UI3D.MUTED, blink))
		UI3D.keycap(_page, Vector2(hx - 34.0, hy), "E", 15, Color(UI3D.GOLD_HI, blink))


func _draw_ending() -> void:
	var view := _page.size
	var a := clampf(_t / 0.6, 0.0, 1.0)
	_page.draw_rect(Rect2(Vector2.ZERO, view), Color(0.02, 0.01, 0.05, 0.9 * a))
	var cx := view.x / 2.0
	_centered(UI3D.BOLD_FONT, "VICTORY  -  WIN %d" % win_number, 130.0, 17, Color(UI3D.GOLD, a))
	_centered(UI3D.TITLE_FONT, ending["title"], 186.0, 50, Color(UI3D.GOLD_HI, a))
	_centered(UI3D.BODY_FONT, ending["sub"], 218.0, 20, Color(UI3D.MUTED, a))
	# The seven moons: lit ones returned, dark ones still swallowed.
	var lit := Lore3D.moons()
	var step := 66.0
	for i in Lore3D.MOONS:
		var c := Vector2(cx + (i - (Lore3D.MOONS - 1) / 2.0) * step, 280.0)
		if i < lit:
			var pop := clampf((_t - 0.3 - i * 0.08) / 0.3, 0.0, 1.0)
			_page.draw_circle(c, 26.0 * pop, Color(0.75, 0.82, 1.0, 0.18 * a))
			_page.draw_circle(c, 17.0 * pop, Color(0.92, 0.94, 1.0, a))
			_page.draw_circle(c + Vector2(-5, -4), 4.0 * pop, Color(0.8, 0.84, 0.95, a))
			_page.draw_circle(c + Vector2(6, 5), 2.6 * pop, Color(0.8, 0.84, 0.95, a))
		else:
			_page.draw_circle(c, 17.0, Color(0.08, 0.04, 0.08, a))
			_page.draw_arc(c, 17.0, 0.0, TAU, 32, Color(0.9, 0.2, 0.25, 0.7 * a), 1.5)
	_centered(UI3D.BODY_FONT, "%d of %d moons in the sky" % [lit, Lore3D.MOONS], 330.0, 17, Color(UI3D.MUTED, a))
	# The lines appear one after another.
	var y := 392.0
	var lines: Array = ending["lines"]
	for i in lines.size():
		var la := clampf((_t - 0.6 - i * 0.7) / 0.6, 0.0, 1.0)
		for words: PackedStringArray in UI3D.wrap_lines(UI3D.BODY_FONT, lines[i], 820.0, 22):
			_centered(UI3D.BODY_FONT, " ".join(words), y, 22, Color(UI3D.CREAM, la))
			y += 28.0
		y += 12.0
	if fully_shown():
		_centered(UI3D.BOLD_FONT, "Press A to continue" if Gamepad3D.using_pad else "Press E or click to continue", view.y - 48.0, 17, Color(UI3D.GOLD, 0.6 + 0.4 * sin(_t * 3.0)))


func _centered(font: Font, s: String, y: float, size: int, tint: Color) -> void:
	_page.draw_string_outline(font, Vector2(0, y), s, HORIZONTAL_ALIGNMENT_CENTER, _page.size.x, size, 5, Color(0.02, 0.01, 0.04, tint.a))
	_page.draw_string(font, Vector2(0, y), s, HORIZONTAL_ALIGNMENT_CENTER, _page.size.x, size, tint)

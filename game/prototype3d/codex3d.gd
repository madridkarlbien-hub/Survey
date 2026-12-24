# Author: Karl Bien Madrid
class_name Codex3D
extends CanvasLayer
## The Talaan: a book of everything met in the 3D runs (weapons, evolutions,
## boons, anting-anting, foes, bosses). Undiscovered entries are dark
## medallions named "???". Tabs along the top; click or use the arrow keys
## to read an entry. Discoveries are written by Meta3D.record_run().

signal closed

const COLS := 8
const CELL := Vector2(128, 104)
const TAB_W := 150.0

var _tab := 0
var _sel := 0
var _page: Control
var _title_font: Font = preload("res://fonts/AlegreyaSC-Bold.ttf")
var _body_font: Font = preload("res://fonts/AlegreyaSans-Regular.ttf")
var _tag_font: Font = preload("res://fonts/AlegreyaSans-Bold.ttf")


func _ready() -> void:
	layer = 21
	process_mode = Node.PROCESS_MODE_ALWAYS
	_page = Control.new()
	_page.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_page.draw.connect(_draw_page)
	_page.gui_input.connect(_on_gui_input)
	add_child(_page)
	visible = false


func is_open() -> bool:
	return visible


func open() -> void:
	_tab = 0
	_sel = 0
	visible = true
	get_tree().paused = true
	_page.queue_redraw()


func close() -> void:
	if not visible:
		return
	visible = false
	get_tree().paused = false
	closed.emit()


func entries() -> Array:
	return Meta3D.codex_entries(Meta3D.CODEX[_tab][0])


func _origin() -> Vector2:
	var view := _page.size
	return Vector2((view.x - COLS * CELL.x) / 2.0, 150)


func _cell_at(pos: Vector2) -> int:
	var local := pos - _origin()
	if local.x < 0 or local.y < 0:
		return -1
	var col := int(local.x / CELL.x)
	var row := int(local.y / CELL.y)
	if col >= COLS:
		return -1
	var i := row * COLS + col
	return i if i < entries().size() else -1


func _tab_at(pos: Vector2) -> int:
	var x := (_page.size.x - Meta3D.CODEX.size() * TAB_W) / 2.0
	if pos.y < 92 or pos.y > 128:
		return -1
	var i := int((pos.x - x) / TAB_W)
	return i if pos.x >= x and i < Meta3D.CODEX.size() else -1


func _on_gui_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		var t := _tab_at(event.position)
		if t >= 0:
			_set_tab(t)
			return
		var c := _cell_at(event.position)
		if c >= 0:
			_sel = c
			Fx.play("hover", 0.06, -6.0)
			_page.queue_redraw()
		elif event.position.y > _page.size.y - 70:
			close()


func _set_tab(t: int) -> void:
	_tab = (t + Meta3D.CODEX.size()) % Meta3D.CODEX.size()
	_sel = 0
	Fx.play("click", 0.05, -8.0)
	_page.queue_redraw()


func _unhandled_input(event: InputEvent) -> void:
	if not visible:
		return
	if event.is_action_pressed("pause") or event.is_action_pressed("interact") or event.is_action_pressed("ui_cancel"):
		get_viewport().set_input_as_handled()
		close()
		return
	if not (event is InputEventKey and event.pressed):
		return
	var n := entries().size()
	match (event as InputEventKey).keycode:
		KEY_Q, KEY_TAB, KEY_PAGEUP:
			_set_tab(_tab - 1 if (event as InputEventKey).keycode != KEY_TAB else _tab + 1)
		KEY_PAGEDOWN, KEY_R:
			_set_tab(_tab + 1)
		KEY_LEFT, KEY_A:
			_sel = (_sel - 1 + n) % n
		KEY_RIGHT, KEY_D:
			_sel = (_sel + 1) % n
		KEY_UP, KEY_W:
			_sel = maxi(0, _sel - COLS)
		KEY_DOWN, KEY_S:
			_sel = mini(n - 1, _sel + COLS)
		_:
			return
	get_viewport().set_input_as_handled()
	_page.queue_redraw()


func _draw_page() -> void:
	var view := _page.size
	_page.draw_rect(Rect2(Vector2.ZERO, view), Color(0.02, 0.01, 0.05, 0.86))
	var count := Meta3D.codex_count()
	_text(_title_font, "Talaan", Vector2(0, 58), view.x, 42, Color(1.0, 0.86, 0.55))
	_text(_body_font, "The book of the gods: %d of %d written.   Q / R or click: change page.   Esc or E: close." % [count.x, count.y], Vector2(0, 84), view.x, 17, Color(0.85, 0.82, 0.78))
	# Tabs.
	var x := (view.x - Meta3D.CODEX.size() * TAB_W) / 2.0
	for i in Meta3D.CODEX.size():
		var cat: String = Meta3D.CODEX[i][0]
		var all := Meta3D.codex_entries(cat)
		var found := all.filter(func(e: Dictionary) -> bool: return Meta3D.discovered(cat, e["id"])).size()
		var rect := Rect2(x + i * TAB_W + 3, 94, TAB_W - 6, 32)
		var on := i == _tab
		_page.draw_rect(rect, Color(0.25, 0.16, 0.12, 0.95) if on else Color(0.1, 0.07, 0.12, 0.9))
		_page.draw_rect(rect, Color(1.0, 0.8, 0.45) if on else Color(0.5, 0.42, 0.35), false, 2.0)
		var tab_label: String = Meta3D.CODEX[i][1] if cat == "words" else "%s  %d/%d" % [Meta3D.CODEX[i][1], found, all.size()]
		_text(_tag_font, tab_label, rect.position + Vector2(0, 22), rect.size.x, 14, Color(1, 0.92, 0.75) if on else Color(0.75, 0.7, 0.65))
	# Grid of medallions.
	var list := entries()
	var origin := _origin()
	var cat_id: String = Meta3D.CODEX[_tab][0]
	for i in list.size():
		var e: Dictionary = list[i]
		var known := Meta3D.discovered(cat_id, e["id"])
		var cell := origin + Vector2(i % COLS, i / COLS) * CELL
		var center := cell + Vector2(CELL.x / 2.0, 36)
		if i == _sel:
			_page.draw_rect(Rect2(cell + Vector2(4, 0), CELL - Vector2(8, 6)), Color(1.0, 0.85, 0.5, 0.12))
			_page.draw_rect(Rect2(cell + Vector2(4, 0), CELL - Vector2(8, 6)), Color(1.0, 0.85, 0.5, 0.7), false, 1.5)
		if known:
			Icons.medallion(_page, e["icon"], center, 26.0, e["color"], 0.4)
		else:
			Icons.medallion(_page, "question", center, 26.0, Color(0.35, 0.33, 0.42), 0.0)
		_text(_body_font, e["name"] if known else "???", cell + Vector2(4, 84), CELL.x - 8, 14, Color(0.95, 0.9, 0.82) if known else Color(0.5, 0.48, 0.55))
	# The selected entry.
	if _sel < list.size():
		var e: Dictionary = list[_sel]
		var known := Meta3D.discovered(cat_id, e["id"])
		var rows := ceili(list.size() / float(COLS))
		var y := origin.y + rows * CELL.y + 14
		var body: String = e["blurb"] if known else ("Not yet met. Speak to them in Kaluwalhatian." if cat_id == "deities" else "Not yet discovered. Meet it in a run to write it here.")
		# This game's telling of the entry (Lore3D), once discovered.
		var lore := Lore3D.codex_lore(cat_id, e["id"]) if known else ""
		var body_lines := mini(3, UI3D.wrap_lines(_body_font, body, 720.0, 17).size())
		var lore_lines := mini(3, UI3D.wrap_lines(_body_font, lore, 700.0, 16).size()) if lore != "" else 0
		var box_h := 56.0 + body_lines * 22.0 + (lore_lines * 21.0 + 30.0 if lore_lines > 0 else 0.0) + 10.0
		var box := Rect2(view.x / 2.0 - 390, y, 780, box_h)
		_page.draw_rect(box, Color(0.08, 0.05, 0.1, 0.95))
		_page.draw_rect(box, Color(1.0, 0.8, 0.45, 0.8), false, 2.0)
		_text(_title_font, e["name"] if known else "???", box.position + Vector2(0, 34), box.size.x, 24, Color(1.0, 0.9, 0.7))
		_page.draw_multiline_string(_body_font, box.position + Vector2(30, 62), body, HORIZONTAL_ALIGNMENT_CENTER, 720, 17, 3, Color(0.88, 0.85, 0.8))
		if lore_lines > 0:
			var ly := box.position.y + 56.0 + body_lines * 22.0 + 8.0
			_page.draw_line(Vector2(box.position.x + 300, ly - 4), Vector2(box.end.x - 300, ly - 4), Color(1.0, 0.8, 0.45, 0.4), 1.0)
			_text(_tag_font, "KUWENTO  -  this game's telling", Vector2(box.position.x, ly + 12), box.size.x, 13, Color(1.0, 0.8, 0.45, 0.75))
			_page.draw_multiline_string(_body_font, Vector2(box.position.x + 40, ly + 32), lore, HORIZONTAL_ALIGNMENT_CENTER, 700, 16, 3, Color(0.8, 0.86, 0.95))
	_text(_tag_font, "[ Close ]", Vector2(0, view.y - 30), view.x, 18, Color(1.0, 0.85, 0.5))


func _text(font: Font, text: String, at: Vector2, width: float, size: int, color: Color) -> void:
	_page.draw_string_outline(font, at, text, HORIZONTAL_ALIGNMENT_CENTER, width, size, 5, Color(0.02, 0.01, 0.04))
	_page.draw_string(font, at, text, HORIZONTAL_ALIGNMENT_CENTER, width, size, color)

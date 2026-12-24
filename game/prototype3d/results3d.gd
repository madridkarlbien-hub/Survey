# Author: Karl Bien Madrid
class_name Results3D
extends CanvasLayer
## The end-of-run screen: victory or defeat, five stat tiles (time, foes,
## rooms, level, Diwa) with "New record!" ribbons, the run's build (weapons
## with levels and evolutions, blessings, boons, anting-anting), damage dealt
## by source, your bests, and a big "Return to Kaluwalhatian" button (the
## hub, to spend Diwa and start again; keys 1 / Enter, 2).

signal play_again
signal to_title

## Damage dealt this run by source group (filled by proto_room.damage_enemy).
static var damage := {}
const GROUPS := {
	"main": "Attacks", "shot": "Attacks", "weapon": "Weapons", "poison": "Weapons",
	"special": "Special", "meteor": "Special", "relic": "Anting-anting",
}
const GROUP_COLORS := {
	"Attacks": Color(1.0, 0.72, 0.4), "Weapons": Color(0.6, 0.85, 1.0), "Special": Color(1.0, 0.55, 0.3),
	"Boons & burns": Color(1.0, 0.9, 0.45), "Anting-anting": Color(1.0, 0.6, 0.9),
}

var won := false
var diwa := 0
var news: Array = []
var hero_id := ""
var omen := ""
var stats := {}
var items: Array = []
## New Talaan (codex) entries written by this run (Meta3D.finish_run).
var codex_found := 0
var _theme: Theme = preload("res://ui/theme.tres")
var _canvas: Control
var _play: Button
var _title: Button
var _time := 0.0


static func reset() -> void:
	damage = {}


static func track(source: String, amount: float) -> void:
	var group: String = GROUPS.get(source, "Boons & burns")
	damage[group] = float(damage.get(group, 0.0)) + amount


## Fills the screen from the run that just ended (call before Run3D.end()).
func setup(did_win: bool, diwa_gain: int, new_records: Array) -> void:
	won = did_win
	diwa = diwa_gain
	news = new_records
	hero_id = Run3D.hero_id
	omen = Run3D.omen
	stats = {"time": Run3D.time, "kills": Run3D.kills, "rooms": Run3D.rooms_cleared, "level": Run3D.level,
		"act": Run3D.act, "room": Run3D.room}
	items = UI3D.build_items()


func _ready() -> void:
	layer = 21
	process_mode = Node.PROCESS_MODE_ALWAYS
	var root := Control.new()
	root.theme = _theme
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(root)
	var dim := ColorRect.new()
	dim.color = Color(0.02, 0.01, 0.04, 0.84)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.add_child(dim)
	_canvas = Control.new()
	_canvas.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_canvas.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_canvas.draw.connect(_draw_screen)
	root.add_child(_canvas)
	var bar := HBoxContainer.new()
	bar.alignment = BoxContainer.ALIGNMENT_CENTER
	bar.add_theme_constant_override("separation", 20)
	bar.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	bar.offset_top = -74
	bar.offset_bottom = -20
	bar.offset_left = -340
	bar.offset_right = 340
	root.add_child(bar)
	_play = _button("1   Return to Kaluwalhatian", 380, func() -> void: play_again.emit())
	_title = _button("2   Title", 200, func() -> void: to_title.emit())
	bar.add_child(_play)
	bar.add_child(_title)
	_play.call_deferred("grab_focus")


func _button(text: String, width: float, action: Callable) -> Button:
	var b := Button.new()
	b.text = text
	b.custom_minimum_size = Vector2(width, 54)
	b.add_theme_font_override("font", UI3D.TITLE_FONT)
	b.add_theme_font_size_override("font_size", 24)
	b.pressed.connect(func() -> void:
		Fx.play("select", 0.04, -3.0)
		action.call())
	b.mouse_entered.connect(func() -> void: b.grab_focus())
	return b


func _process(delta: float) -> void:
	_time += delta
	_canvas.queue_redraw()


func _unhandled_input(event: InputEvent) -> void:
	if not (event is InputEventKey) or not event.pressed or event.echo:
		return
	var key := (event as InputEventKey).keycode
	if key == KEY_1:
		get_viewport().set_input_as_handled()
		_play.pressed.emit()
	elif key == KEY_2:
		get_viewport().set_input_as_handled()
		_title.pressed.emit()


func has_record(what: String) -> bool:
	return what in news


func _draw_screen() -> void:
	var view := _canvas.get_viewport_rect().size
	var c := _canvas
	var reveal := clampf(_time * 2.5, 0.0, 1.0)
	c.modulate.a = reveal
	# Title and who ran.
	var head := "Victory!  The night is saved." if won else "Fallen in Act %d" % (int(stats["act"]) + 1)
	var head_color := Color(1.0, 0.86, 0.5) if won else Color(1.0, 0.55, 0.5)
	c.draw_string(UI3D.TITLE_FONT, Vector2(0, 62), head, HORIZONTAL_ALIGNMENT_CENTER, view.x, 46, head_color)
	var hero: Dictionary = Data3D.HEROES.get(hero_id, {"name": hero_id})
	var sub: String = hero["name"]
	if omen != "" and Data3D.OMENS.has(omen):
		sub += "   -   Omen: " + String(Data3D.OMENS[omen]["name"])
	if not won:
		sub += "   -   reached room %d of 15" % (int(stats["act"]) * (Data3D.ROOMS_PER_ACT + 1) + int(stats["room"]) + 1)
	c.draw_string(UI3D.BODY_FONT, Vector2(0, 94), sub, HORIZONTAL_ALIGNMENT_CENTER, view.x, 20, UI3D.MUTED)
	_draw_tiles(view)
	var top := 236.0
	var bottom := view.y - 120.0
	var gap := 20.0
	var total := minf(view.x - 80.0, 1400.0)
	var x0 := (view.x - total) / 2.0
	var left := Rect2(x0, top, total * 0.58 - gap / 2.0, bottom - top)
	var right := Rect2(left.end.x + gap, top, total - left.size.x - gap, bottom - top)
	_draw_build(left)
	_draw_damage(right)
	c.draw_string(UI3D.BODY_FONT, Vector2(0, view.y - 94), _records_line(), HORIZONTAL_ALIGNMENT_CENTER, view.x, 17, UI3D.MUTED)


func _draw_tiles(view: Vector2) -> void:
	var tiles := [
		["Time", UI3D.clock(float(stats["time"])), "fastest win", Color(0.8, 0.9, 1.0)],
		["Foes slain", str(stats["kills"]), "most foes slain", Color(1.0, 0.6, 0.55)],
		["Rooms cleared", str(stats["rooms"]), "furthest room", Color(0.7, 0.95, 0.6)],
		["Level", str(stats["level"]), "", Color(0.55, 0.85, 1.0)],
		["Diwa earned", "+%d" % diwa, "", Color(1.0, 0.84, 0.42)],
	]
	var w := minf(200.0, (view.x - 120.0) / tiles.size() - 14.0)
	var total := tiles.size() * w + (tiles.size() - 1) * 14.0
	var x := (view.x - total) / 2.0
	for t: Array in tiles:
		var rect := Rect2(x, 120, w, 92)
		var record: bool = t[2] != "" and has_record(t[2])
		UI3D.panel(_canvas, rect, UI3D.GOLD_HI if record else UI3D.GOLD)
		_canvas.draw_string(UI3D.BOLD_FONT, rect.position + Vector2(0, 30), String(t[0]).to_upper(), HORIZONTAL_ALIGNMENT_CENTER, w, 16, UI3D.MUTED)
		_canvas.draw_string(UI3D.TITLE_FONT, rect.position + Vector2(0, 74), t[1], HORIZONTAL_ALIGNMENT_CENTER, w, 38, t[3])
		if record:
			# A gold ribbon across the top edge that gently pulses.
			var pulse := 0.85 + 0.15 * sin(_time * 5.0)
			var ribbon := Rect2(rect.position.x + 16, rect.position.y - 13, w - 32, 24)
			_canvas.draw_rect(ribbon, Color(0.75, 0.5, 0.12) * pulse)
			_canvas.draw_rect(ribbon, UI3D.GOLD_HI, false, 1.2)
			_canvas.draw_string(UI3D.TITLE_FONT, ribbon.position + Vector2(0, 18), "New record!", HORIZONTAL_ALIGNMENT_CENTER, ribbon.size.x, 16, Color(1, 0.97, 0.88))
		x += w + 14.0


func _draw_build(rect: Rect2) -> void:
	var c := _canvas
	UI3D.panel(c, rect)
	c.draw_string(UI3D.TITLE_FONT, rect.position + Vector2(18, 32), "Your build", HORIZONTAL_ALIGNMENT_LEFT, -1, 24, UI3D.GOLD_HI)
	if items.is_empty():
		c.draw_string(UI3D.BODY_FONT, rect.position + Vector2(18, 70), "No weapons or blessings this time.", HORIZONTAL_ALIGNMENT_LEFT, -1, 18, UI3D.MUTED)
		return
	# Weapons and blessings as rows (two columns), boons and relics as chips.
	var leveled: Array = items.filter(func(i: Dictionary) -> bool: return int(i["max"]) > 0)
	var others: Array = items.filter(func(i: Dictionary) -> bool: return int(i["max"]) == 0)
	var col_w := (rect.size.x - 36.0) / 2.0
	var row_h := 40.0
	var y0 := rect.position.y + 50.0
	var max_rows := int((rect.size.y - 60.0 - (60.0 if not others.is_empty() else 0.0)) / row_h)
	for i in leveled.size():
		var col := i / maxi(1, max_rows)
		if col > 1:
			break
		var row := i % maxi(1, max_rows)
		var at := Vector2(rect.position.x + 18 + col * col_w, y0 + row * row_h)
		var it: Dictionary = leveled[i]
		Icons.medallion(c, it["icon"], at + Vector2(16, 16), 14.0, it["color"])
		var name_color := UI3D.GOLD_HI if it["evolved"] else UI3D.CREAM
		c.draw_string(UI3D.BOLD_FONT, at + Vector2(40, 16), it["name"], HORIZONTAL_ALIGNMENT_LEFT, col_w - 50, 18, name_color)
		var tag := "Evolved" if it["evolved"] else "Lv %d" % it["level"]
		c.draw_string(UI3D.BODY_FONT, at + Vector2(40, 34), String(it["kind"]) + "  -  " + tag, HORIZONTAL_ALIGNMENT_LEFT, col_w - 50, 16, UI3D.MUTED)
	if others.is_empty():
		return
	var y := rect.end.y - 52.0
	c.draw_line(Vector2(rect.position.x + 18, y - 14), Vector2(rect.end.x - 18, y - 14), Color(UI3D.GOLD, 0.35), 1.0)
	var x := rect.position.x + 18.0
	for it: Dictionary in others:
		var label: String = it["name"]
		var w := UI3D.BOLD_FONT.get_string_size(label, HORIZONTAL_ALIGNMENT_LEFT, -1, 16).x + 40.0
		if x + w > rect.end.x - 18:
			c.draw_string(UI3D.BOLD_FONT, Vector2(x, y + 22), "+%d more" % (others.size() - others.find(it)), HORIZONTAL_ALIGNMENT_LEFT, -1, 16, UI3D.MUTED)
			break
		Icons.medallion(c, it["icon"], Vector2(x + 12, y + 16), 11.0, it["color"])
		c.draw_string(UI3D.BOLD_FONT, Vector2(x + 28, y + 22), label, HORIZONTAL_ALIGNMENT_LEFT, -1, 16, (it["color"] as Color).lerp(Color.WHITE, 0.4))
		x += w + 8.0


func _draw_damage(rect: Rect2) -> void:
	var c := _canvas
	UI3D.panel(c, rect)
	c.draw_string(UI3D.TITLE_FONT, rect.position + Vector2(18, 32), "Damage dealt", HORIZONTAL_ALIGNMENT_LEFT, -1, 24, UI3D.GOLD_HI)
	var total := 0.0
	for k in damage:
		total += float(damage[k])
	c.draw_string(UI3D.BOLD_FONT, rect.position + Vector2(0, 32), _short(total), HORIZONTAL_ALIGNMENT_RIGHT, rect.size.x - 18, 20, UI3D.CREAM)
	if total <= 0.0:
		c.draw_string(UI3D.BODY_FONT, rect.position + Vector2(18, 70), "No damage dealt.", HORIZONTAL_ALIGNMENT_LEFT, -1, 18, UI3D.MUTED)
		return
	var keys := damage.keys()
	keys.sort_custom(func(a: String, b: String) -> bool: return float(damage[a]) > float(damage[b]))
	var y := rect.position.y + 66.0
	var bar_w := rect.size.x - 36.0
	for k: String in keys:
		if y > rect.end.y - 30.0:
			break
		var v := float(damage[k])
		var frac := v / total
		var color: Color = GROUP_COLORS.get(k, UI3D.CREAM)
		c.draw_string(UI3D.BOLD_FONT, Vector2(rect.position.x + 18, y), k, HORIZONTAL_ALIGNMENT_LEFT, -1, 18, UI3D.CREAM)
		c.draw_string(UI3D.BOLD_FONT, Vector2(rect.position.x + 18, y), "%s  (%d%%)" % [_short(v), int(round(frac * 100.0))], HORIZONTAL_ALIGNMENT_RIGHT, bar_w, 17, UI3D.GOLD_HI)
		var bar := Rect2(rect.position.x + 18, y + 8, bar_w, 9)
		c.draw_rect(bar, Color(1, 1, 1, 0.08))
		c.draw_rect(Rect2(bar.position, Vector2(bar_w * frac * clampf(_time * 1.5, 0.0, 1.0), bar.size.y)), color)
		y += 44.0


static func _short(v: float) -> String:
	if v >= 1_000_000.0:
		return "%.1fM" % (v / 1_000_000.0)
	if v >= 10_000.0:
		return "%dk" % int(v / 1000.0)
	return str(int(v))


func _records_line() -> String:
	var r := SaveData.records
	var text := "Your bests:  room %d of 15   -   %d foes" % [int(r.get("best_rooms", 0)), int(r.get("best_kills", 0))]
	if r.has("best_time"):
		text += "   -   fastest win " + UI3D.clock(float(r["best_time"]))
	var wins := int(r.get("wins", 0))
	text += "   -   %d %s in %d runs" % [wins, "win" if wins == 1 else "wins", int(r.get("runs", 0))]
	if codex_found > 0:
		text += "   -   %d new in the Talaan" % codex_found
	return text

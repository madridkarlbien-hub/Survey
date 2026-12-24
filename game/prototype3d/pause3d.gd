# Author: Karl Bien Madrid
class_name Pause3D
extends CanvasLayer
## The pause menu of the 3D run. Three pages:
## - Paused: Resume / Settings / How to play / Give up / Kaluwalhatian (keys 1-5),
##   with your build beside it (hover an icon for what it does).
## - Settings: music and effects volume, screen shake, low effects, damage
##   numbers. Saved at once in SaveData.
## - How to play: the controls and how a run works.
## Esc resumes from the first page and goes back from the others.

const PAGES := ["main", "settings", "howto"]

var room: Node
var page := "main"
var _theme: Theme = preload("res://ui/theme.tres")
var _root: Control
var _pages := {}
var _main_buttons: Array[Button] = []
var _give_up: Button
var _confirm_give_up := false
var _subtitle: Label
var _build: BuildPanel
var sliders := {}
var toggles := {}


func _ready() -> void:
	layer = 22
	process_mode = Node.PROCESS_MODE_ALWAYS
	visible = false
	_root = Control.new()
	_root.theme = _theme
	_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(_root)
	var dim := ColorRect.new()
	dim.color = Color(0.02, 0.01, 0.04, 0.86)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_root.add_child(dim)
	_pages["main"] = _build_main()
	_pages["settings"] = _build_settings()
	_pages["howto"] = _build_howto()


func is_open() -> bool:
	return visible


func open() -> void:
	visible = true
	get_tree().paused = true
	_confirm_give_up = false
	_give_up.text = "4   Give up"
	_set_banner(false)
	if Run3D.active:
		_subtitle.text = "Act %d  -  Room %d of %d  -  %s. Your run waits while you rest." % [
			Run3D.act + 1, Run3D.room + 1, Data3D.ROOMS_PER_ACT + 1, UI3D.clock(Run3D.time)]
	_sync_settings()
	show_page("main")
	Fx.play("hover", 0.02, -4.0)


func close() -> void:
	visible = false
	get_tree().paused = false
	_set_banner(true)


## The room's big banner text would show through the dim: hide it meanwhile.
func _set_banner(on: bool) -> void:
	var b: Variant = room.get("_banner") if room else null
	if b is CanvasItem:
		(b as CanvasItem).visible = on


func show_page(id: String) -> void:
	page = id
	for key in _pages:
		(_pages[key] as Control).visible = key == id
	var first: Control = _main_buttons[0]
	if id == "settings":
		first = sliders["music"]
	elif id == "howto":
		first = (_pages["howto"] as Control).find_child("Back", true, false)
	first.call_deferred("grab_focus")


func _unhandled_input(event: InputEvent) -> void:
	if not visible:
		return
	if event.is_action_pressed("pause"):
		get_viewport().set_input_as_handled()
		if page == "main":
			close()
		else:
			show_page("main")
		return
	if event.is_action_pressed("ui_cancel"): # gamepad B: back, or resume
		get_viewport().set_input_as_handled()
		if page == "main":
			close.call_deferred() # after this frame, so B does not also dash
		else:
			show_page("main")
		return
	if page == "main" and event is InputEventKey and event.pressed and not event.echo:
		var key := (event as InputEventKey).keycode
		if key >= KEY_1 and key <= KEY_5:
			get_viewport().set_input_as_handled()
			_main_buttons[key - KEY_1].pressed.emit()


# --- Pages -------------------------------------------------------------------

func _page_box(title: String) -> VBoxContainer:
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_root.add_child(center)
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 14)
	center.add_child(box)
	box.add_child(_label(title, UI3D.TITLE_FONT, 44, Color(1.0, 0.86, 0.55), true))
	return box


func _build_main() -> Control:
	var box := _page_box("Paused")
	_subtitle = _label("", UI3D.BODY_FONT, 20, UI3D.MUTED, true)
	box.add_child(_subtitle)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 36)
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	box.add_child(row)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 10)
	row.add_child(col)
	var actions := [["Resume", close], ["Settings", func() -> void: show_page("settings")],
		["How to play", func() -> void: show_page("howto")], ["Give up", _on_give_up], ["Return to Kaluwalhatian", _on_title]]
	for i in actions.size():
		var b := _button("%d   %s" % [i + 1, actions[i][0]], actions[i][1])
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		col.add_child(b)
		_main_buttons.append(b)
	_give_up = _main_buttons[3]
	_build = BuildPanel.new()
	row.add_child(_build)
	return box.get_parent()


func _build_settings() -> Control:
	var box := _page_box("Settings")
	box.add_child(_label("Changes are saved right away.", UI3D.BODY_FONT, 18, UI3D.MUTED, true))
	var grid := GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 28)
	grid.add_theme_constant_override("v_separation", 14)
	box.add_child(grid)
	sliders["music"] = _slider(grid, "Music volume", func(v: float) -> void:
		SaveData.music_volume = v
		_save())
	sliders["sfx"] = _slider(grid, "Effects volume", func(v: float) -> void:
		SaveData.sfx_volume = v
		_save()
		Fx.play("hit", 0.05, -4.0))
	toggles["shake"] = _toggle(grid, "Screen shake", "Camera kicks on big hits.", func(on: bool) -> void:
		SaveData.screen_shake = on
		_save())
	toggles["low"] = _toggle(grid, "Low effects", "Fewer particles and lights (faster on old PCs).", func(on: bool) -> void:
		SaveData.low_effects = on
		if room and room.get("vfx"):
			room.vfx.low = on
		_save())
	toggles["numbers"] = _toggle(grid, "Damage numbers", "Numbers pop over foes you hit.", func(on: bool) -> void:
		SaveData.show_damage_numbers = on
		_save())
	var back := _button("Back", func() -> void: show_page("main"))
	back.name = "Back"
	box.add_child(_centered(back))
	return box.get_parent()


func _build_howto() -> Control:
	var box := _page_box("How to play")
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 28)
	box.add_child(row)
	row.add_child(HowTo.new())
	var back := _button("Back", func() -> void: show_page("main"))
	back.name = "Back"
	box.add_child(_centered(back))
	return box.get_parent()


func _save() -> void:
	SaveData.save_game()
	Fx.apply_volumes()


func _sync_settings() -> void:
	(sliders["music"] as HSlider).set_value_no_signal(SaveData.music_volume)
	(sliders["sfx"] as HSlider).set_value_no_signal(SaveData.sfx_volume)
	(toggles["shake"] as CheckButton).set_pressed_no_signal(SaveData.screen_shake)
	(toggles["low"] as CheckButton).set_pressed_no_signal(SaveData.low_effects)
	(toggles["numbers"] as CheckButton).set_pressed_no_signal(SaveData.show_damage_numbers)
	_build.queue_redraw()


func _on_give_up() -> void:
	if not _confirm_give_up:
		_confirm_give_up = true
		_give_up.text = "4   Really give up?"
		return
	close()
	if room and room.has_method("give_up"):
		room.give_up()


## Leave the run for the hub (no Diwa for an abandoned run; Give up pays out).
func _on_title() -> void:
	close()
	if room and room.has_method("_to_hub"):
		room._to_hub()
	elif room and room.has_method("_to_title"):
		room._to_title()


# --- Widgets -----------------------------------------------------------------

func _label(text: String, font: Font, size: int, color: Color, center := false) -> Label:
	var label := Label.new()
	label.text = text
	label.add_theme_font_override("font", font)
	label.add_theme_font_size_override("font_size", size)
	label.add_theme_color_override("font_color", color)
	label.add_theme_color_override("font_outline_color", Color.BLACK)
	label.add_theme_constant_override("outline_size", 5)
	if center:
		label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	return label


func _button(text: String, action: Callable) -> Button:
	var b := Button.new()
	b.text = text
	b.custom_minimum_size = Vector2(260, 48)
	b.add_theme_font_override("font", UI3D.TITLE_FONT)
	b.add_theme_font_size_override("font_size", 22)
	b.pressed.connect(func() -> void:
		Fx.play("select", 0.04, -4.0)
		action.call())
	b.mouse_entered.connect(func() -> void: b.grab_focus())
	return b


func _centered(c: Control) -> Control:
	var wrap := CenterContainer.new()
	wrap.add_child(c)
	return wrap


func _slider(grid: GridContainer, text: String, on_change: Callable) -> HSlider:
	grid.add_child(_label(text, UI3D.BOLD_FONT, 22, UI3D.CREAM))
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 12)
	var s := HSlider.new()
	s.min_value = 0.0
	s.max_value = 1.0
	s.step = 0.05
	s.custom_minimum_size = Vector2(300, 32)
	s.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	var pct := _label("", UI3D.BOLD_FONT, 20, UI3D.GOLD_HI)
	pct.custom_minimum_size = Vector2(60, 0)
	s.value_changed.connect(func(v: float) -> void:
		pct.text = "%d%%" % int(round(v * 100.0))
		on_change.call(v))
	s.changed.connect(func() -> void: pct.text = "%d%%" % int(round(s.value * 100.0)))
	s.mouse_entered.connect(func() -> void: s.grab_focus())
	row.add_child(s)
	row.add_child(pct)
	grid.add_child(row)
	# Keep the % label right when the value is set without a signal.
	s.draw.connect(func() -> void: pct.text = "%d%%" % int(round(s.value * 100.0)))
	return s


func _toggle(grid: GridContainer, text: String, help: String, on_change: Callable) -> CheckButton:
	var labels := VBoxContainer.new()
	labels.add_theme_constant_override("separation", 0)
	labels.add_child(_label(text, UI3D.BOLD_FONT, 22, UI3D.CREAM))
	labels.add_child(_label(help, UI3D.BODY_FONT, 16, UI3D.MUTED))
	grid.add_child(labels)
	var t := CheckButton.new()
	t.text = ""
	t.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	t.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	t.toggled.connect(func(on: bool) -> void:
		Fx.play("select", 0.04, -6.0)
		on_change.call(on))
	t.mouse_entered.connect(func() -> void: t.grab_focus())
	grid.add_child(t)
	return t


## Your build as icons with level pips; hovering one shows what it does.
class BuildPanel extends Control:
	const CELL := 52.0
	const COLS := 6
	var _hover := -1

	func _init() -> void:
		custom_minimum_size = Vector2(COLS * CELL + 24, 330)
		mouse_filter = Control.MOUSE_FILTER_PASS

	func _process(_delta: float) -> void:
		if not is_visible_in_tree():
			return
		var h := _cell_at(get_local_mouse_position())
		if h != _hover:
			_hover = h
			queue_redraw()

	func _cell_at(p: Vector2) -> int:
		var items := UI3D.build_items()
		for i in items.size():
			if _cell_center(i).distance_to(p) < CELL * 0.45:
				return i
		return -1

	func _cell_center(i: int) -> Vector2:
		return Vector2(12 + CELL / 2.0 + (i % COLS) * CELL, 46 + CELL / 2.0 + (i / COLS) * (CELL + 8))

	func _draw() -> void:
		var items := UI3D.build_items()
		UI3D.panel(self, Rect2(Vector2.ZERO, size))
		draw_string(UI3D.TITLE_FONT, Vector2(14, 30), "Your build", HORIZONTAL_ALIGNMENT_LEFT, -1, 22, UI3D.GOLD_HI)
		draw_string(UI3D.BODY_FONT, Vector2(0, 30), "hover for details", HORIZONTAL_ALIGNMENT_RIGHT, size.x - 14, 16, UI3D.MUTED)
		if items.is_empty():
			draw_string(UI3D.BODY_FONT, Vector2(14, 80), "Nothing yet. Level up to get weapons.", HORIZONTAL_ALIGNMENT_LEFT, size.x - 28, 18, UI3D.MUTED)
			return
		for i in items.size():
			var item: Dictionary = items[i]
			var c := _cell_center(i)
			if i == _hover:
				draw_circle(c, 23.0, Color(UI3D.GOLD, 0.25))
			Icons.medallion(self, item["icon"], c, 18.0, item["color"], 0.6 if i == _hover else 0.0)
			UI3D.pips(self, c + Vector2(0, 26), item)
		var show := _hover if _hover >= 0 else -1
		var rows := ceili(items.size() / float(COLS))
		var top := 46 + rows * (CELL + 8) + 6.0
		draw_line(Vector2(14, top), Vector2(size.x - 14, top), Color(UI3D.GOLD, 0.4), 1.0)
		if show < 0:
			UI3D.rich(self, UI3D.BODY_FONT, Vector2(14, top + 28), "%d weapons, %d blessings, %d boons, %d anting-anting." % [
				Run3D.weapons.size(), Run3D.passives.size(), Run3D.boons.size(), Run3D.relics.size()], size.x - 28, 18, UI3D.MUTED)
			return
		var it: Dictionary = items[show]
		draw_string(UI3D.TITLE_FONT, Vector2(14, top + 28), it["name"], HORIZONTAL_ALIGNMENT_LEFT, size.x - 28, 21, (it["color"] as Color).lerp(Color.WHITE, 0.35))
		var kind: String = it["kind"]
		if int(it["max"]) > 0:
			kind += "  -  Lv %d of %d" % [it["level"], it["max"]]
		if it["evolved"]:
			kind += "  -  Evolved"
		UI3D.rich(self, UI3D.BOLD_FONT, Vector2(14, top + 50), kind.to_upper(), size.x - 28, 16, UI3D.MUTED)
		UI3D.rich(self, UI3D.BODY_FONT, Vector2(14, top + 74), it["desc"], size.x - 28, 18, UI3D.CREAM, UI3D.GOLD_HI, HORIZONTAL_ALIGNMENT_LEFT, 4)


## The controls and the shape of a run, drawn as two panels.
class HowTo extends Control:
	const CONTROLS := [
		["W A S D", "Move (arrow keys work too)"],
		["Space", "Dash: a quick, safe dodge"],
		["Q", "Special, when its bar glows"],
		["Esc", "Pause, settings, this page"],
		["1 - 5", "Pick a card (or click it)"],
	]
	## The same rows with a gamepad (glyph tokens, see Gamepad3D).
	const PAD_KEYS := {"W A S D": "@LS", "Space": "@B", "Q": "@Y", "Esc": "@START", "1 - 5": "@DPAD @A"}
	const RUN := [
		"Attacks are automatic. Your job is to move, dodge and choose.",
		"Kill foes for blue XP wisps. Each level gives a card: a new weapon, a level for one you own, or a blessing.",
		"A weapon at Lv 5 plus its paired blessing Evolves into a stronger form.",
		"Clear a room, take its reward, then walk into a door. Each door shows its reward first.",
		"3 acts of 4 rooms, each ending in a boss. 15 rooms in all.",
		"Dying still earns Diwa. Every run is shuffled.",
	]

	func _init() -> void:
		custom_minimum_size = Vector2(900, 360)

	func _draw() -> void:
		var left := Rect2(0, 0, 400, size.y)
		var right := Rect2(420, 0, size.x - 420, size.y)
		UI3D.panel(self, left)
		UI3D.panel(self, right)
		draw_string(UI3D.TITLE_FONT, left.position + Vector2(18, 34), "Controls", HORIZONTAL_ALIGNMENT_LEFT, -1, 24, UI3D.GOLD_HI)
		var y := 90.0
		for row: Array in CONTROLS:
			var keys: PackedStringArray = String(PAD_KEYS.get(row[0], row[0]) if Gamepad3D.using_pad else row[0]).split(" ")
			var x := 18.0
			draw_string(UI3D.BODY_FONT, Vector2(150, y), row[1], HORIZONTAL_ALIGNMENT_LEFT, left.size.x - 166, 17, UI3D.CREAM)
			for k in keys:
				if k == "-":
					draw_string(UI3D.BOLD_FONT, Vector2(x, y), "-", HORIZONTAL_ALIGNMENT_LEFT, -1, 18, UI3D.CREAM)
					x += 12.0
					continue
				x += UI3D.keycap(self, Vector2(x, y), k, 16) + 4.0
			y += 52.0
		draw_string(UI3D.TITLE_FONT, right.position + Vector2(18, 34), "How a run works", HORIZONTAL_ALIGNMENT_LEFT, -1, 24, UI3D.GOLD_HI)
		y = 72.0
		for line: String in RUN:
			draw_colored_polygon(PackedVector2Array([Vector2(right.position.x + 22, y - 9), Vector2(right.position.x + 27, y - 4),
				Vector2(right.position.x + 22, y + 1), Vector2(right.position.x + 17, y - 4)]), UI3D.GOLD)
			y += UI3D.rich(self, UI3D.BODY_FONT, Vector2(right.position.x + 36, y), line, right.size.x - 54, 18, UI3D.CREAM) + 8.0

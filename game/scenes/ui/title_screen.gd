# Author: Karl Bien Madrid
extends Control
## The title screen: the Bakunawa's moon, the game's name, and Play, Settings,
## Credits and Quit. The first time you play, a short story is told first.

## Play opens Kaluwalhatian, the 3D hub; "Classic 2D" keeps the legacy game.
const HUB_SCENE := "res://prototype3d/hub3d.tscn"
const CLASSIC_HUB_SCENE := "res://scenes/hub/hub.tscn"
const STORY := [
	"Long ago, Bathala hung seven moons in the sky to light the night.",
	"But the Bakunawa, great serpent of the sea, rose from the deep\nand swallowed them, one by one.",
	"Tonight it hunts the last moon.\nIts hunger spreads like a fever, corrupting the creatures of the land.",
	"Yet not all have fallen.\nBathala calls on the uncorrupted - tikbalang, kapre, diwata and more -\nto stand against the endless night.",
]
const STARS := 160
const SUBTITLE_HINT := "A roguelike of Filipino folklore    -    by Karl Bien Madrid"

var _story_index := -1
var _stars: Array[Vector3] = []
var _settings: SettingsMenu
var _buttons: VBoxContainer
var _story_label: Label
var _hint: Label
var _time := 0.0
var _credits_open := false


func _ready() -> void:
	Fx.music("hub")
	var rng := RandomNumberGenerator.new()
	rng.seed = 11
	for i in STARS:
		_stars.append(Vector3(rng.randf(), rng.randf(), rng.randf_range(0.5, 2.0)))
	_build()
	_settings = SettingsMenu.new()
	add_child(_settings)
	_settings.closed.connect(func() -> void:
		get_tree().paused = false
		_buttons.get_child(0).grab_focus())


func _process(delta: float) -> void:
	_time += delta
	queue_redraw()


func play() -> void:
	Fx.play("select")
	if SaveData.runs == 0 and not SaveData.seen_story:
		_story_index = 0
		_buttons.hide()
		_show_story()
	else:
		_go_to_hub()


func _show_story() -> void:
	if _story_index >= STORY.size():
		SaveData.seen_story = true
		SaveData.save_game()
		_go_to_hub()
		return
	_story_label.text = STORY[_story_index]
	_story_label.show()
	_hint.text = "Press any key or tap to continue"


func _go_to_hub() -> void:
	Run3D.end()
	Fx.change_scene(HUB_SCENE)


func _input(event: InputEvent) -> void:
	if _story_index < 0 and not _credits_open:
		return
	var pressed: bool = (event is InputEventKey and event.pressed and not event.echo) \
			or (event is InputEventMouseButton and event.pressed) \
			or (event is InputEventScreenTouch and event.pressed) \
			or (event is InputEventJoypadButton and event.pressed)
	if not pressed:
		return
	get_viewport().set_input_as_handled()
	Fx.play("click")
	if _credits_open:
		_credits_open = false
		_story_label.hide()
		_buttons.show()
		_hint.text = SUBTITLE_HINT
		_buttons.get_child(0).grab_focus()
		return
	_story_index += 1
	_show_story()


func _build() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	# Right side: the corrupted Bakunawa coiled around the last moon (drawn in
	# _draw), with the serpent art on top.
	var serpent := TextureRect.new()
	serpent.texture = load("res://art/enemies/bakunawa.png")
	serpent.set_anchors_preset(Control.PRESET_CENTER_RIGHT)
	serpent.position = Vector2(-560, -330)
	serpent.size = Vector2(470, 660)
	serpent.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	serpent.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	serpent.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(serpent)
	# Left side: the logo and the menu.
	var logo := VBoxContainer.new()
	logo.set_anchors_preset(Control.PRESET_CENTER_LEFT)
	logo.position = Vector2(110, -250)
	logo.size = Vector2(520, 0)
	logo.add_theme_constant_override("separation", 0)
	add_child(logo)
	var baybayin := Label.new()
	baybayin.text = "ᜀᜎᜋᜆ᜔"
	baybayin.add_theme_font_override("font", load("res://fonts/NotoSansTagalog-Regular.ttf"))
	baybayin.add_theme_font_size_override("font_size", 34)
	baybayin.add_theme_color_override("font_color", Color(0.9, 0.3, 0.35))
	logo.add_child(baybayin)
	var title := Label.new()
	title.text = "ALAMAT"
	title.add_theme_font_override("font", load("res://fonts/AlegreyaSC-Black.ttf"))
	title.add_theme_font_size_override("font_size", 112)
	title.add_theme_color_override("font_color", Color(1, 0.85, 0.45))
	title.add_theme_color_override("font_outline_color", Color(0.2, 0.05, 0.08))
	title.add_theme_constant_override("outline_size", 16)
	title.add_theme_color_override("font_shadow_color", Color(0.9, 0.2, 0.25, 0.35))
	title.add_theme_constant_override("shadow_offset_y", 6)
	logo.add_child(title)
	var subtitle := Label.new()
	subtitle.text = "Gabi ng Bakunawa"
	subtitle.add_theme_font_override("font", load("res://fonts/AlegreyaSans-Italic.ttf"))
	subtitle.add_theme_font_size_override("font_size", 32)
	subtitle.add_theme_color_override("font_color", Color(0.85, 0.8, 1.0))
	logo.add_child(subtitle)
	var spacer := Control.new()
	spacer.custom_minimum_size = Vector2(0, 36)
	logo.add_child(spacer)
	_buttons = VBoxContainer.new()
	_buttons.add_theme_constant_override("separation", 10)
	_buttons.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	logo.add_child(_buttons)
	_add_button("Play", play)
	_add_button("Settings", func() -> void: _settings.open())
	_add_button("Credits", _show_credits)
	if not OS.has_feature("web"):
		_add_button("Quit", func() -> void: get_tree().quit())
	var classic := _add_button("Classic 2D", func() -> void: Fx.change_scene(CLASSIC_HUB_SCENE))
	classic.custom_minimum_size = Vector2(160, 34)
	classic.add_theme_font_size_override("font_size", 16)
	classic.modulate = Color(1, 1, 1, 0.7)
	_buttons.get_child(0).grab_focus()
	_story_label = Label.new()
	_story_label.set_anchors_preset(Control.PRESET_FULL_RECT)
	_story_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_story_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_story_label.add_theme_font_override("font", load("res://fonts/AlegreyaSans-Italic.ttf"))
	_story_label.add_theme_font_size_override("font_size", 30)
	_story_label.add_theme_color_override("font_outline_color", Color.BLACK)
	_story_label.add_theme_constant_override("outline_size", 10)
	_story_label.hide()
	# A dark veil behind story and credits text, so it never mixes with the logo.
	var veil := ColorRect.new()
	veil.set_anchors_preset(Control.PRESET_FULL_RECT)
	veil.color = Color(0.03, 0.02, 0.06, 0.88)
	veil.mouse_filter = Control.MOUSE_FILTER_IGNORE
	veil.hide()
	add_child(veil)
	add_child(_story_label)
	_story_label.visibility_changed.connect(func() -> void: veil.visible = _story_label.visible)
	_hint = Label.new()
	_hint.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	_hint.position = Vector2(-400, -44)
	_hint.size = Vector2(800, 30)
	_hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_hint.add_theme_font_size_override("font_size", 16)
	_hint.modulate = Color(1, 1, 1, 0.6)
	_hint.text = SUBTITLE_HINT
	add_child(_hint)


func _add_button(text: String, action: Callable) -> Button:
	var button := Button.new()
	button.text = text
	button.custom_minimum_size = Vector2(300, 52)
	button.add_theme_font_size_override("font_size", 24)
	button.pressed.connect(action)
	button.focus_entered.connect(func() -> void: Fx.play("click", 0.05, -12.0))
	_buttons.add_child(button)
	return button


func _show_credits() -> void:
	_buttons.hide()
	_story_label.text = "ALAMAT: Gabi ng Bakunawa\n\nCreated by Karl Bien Madrid\nCharacter designs by Karl Bien Madrid\nMade in Godot Engine\n\nInspired by the myths and folklore of the Philippines."
	_story_label.show()
	_hint.text = "Press any key or tap to go back"
	# Wait a frame so the click that opened the credits doesn't close them.
	await get_tree().process_frame
	_credits_open = true


func _draw() -> void:
	var view := get_viewport_rect().size
	# Sky: a deep gradient with a red haze near the horizon.
	var sky := PackedColorArray([Color("0b0812"), Color("0b0812"), Color("2a0d1a"), Color("2a0d1a")])
	draw_polygon(PackedVector2Array([Vector2.ZERO, Vector2(view.x, 0), view, Vector2(0, view.y)]), sky)
	for star in _stars:
		var twinkle := 0.5 + 0.5 * sin(_time * star.z * 2.0 + star.x * 40.0)
		draw_circle(Vector2(star.x * view.x, star.y * view.y * 0.85), star.z, Color(1, 1, 1, 0.25 + 0.5 * twinkle))
	# The last moon behind the serpent, a shadow biting into it.
	var moon := Vector2(view.x - 560, 190)
	for k in 5:
		draw_circle(moon, 150.0 + k * 26.0, Color(0.95, 0.5, 0.45, 0.05))
	draw_circle(moon, 140.0, Color(0.97, 0.9, 0.78))
	draw_circle(moon + Vector2(-40, -26), 22.0, Color(0.9, 0.82, 0.7))
	draw_circle(moon + Vector2(34, 40), 15.0, Color(0.9, 0.82, 0.7))
	draw_circle(moon + Vector2(-10, 60), 10.0, Color(0.9, 0.82, 0.7))
	var bite := 70.0 + 20.0 * sin(_time * 0.35)
	draw_circle(moon + Vector2(bite, -16), 132.0, Color(0.11, 0.05, 0.1, 0.94))
	# Waves of the sea along the bottom, rolling.
	for row in 3:
		var y0 := view.y - 70.0 + row * 26.0
		var color := Color(0.08, 0.1, 0.2).lerp(Color(0.04, 0.04, 0.08), row / 2.0)
		var pts := PackedVector2Array([Vector2(0, view.y)])
		for k in 41:
			var x := view.x * k / 40.0
			pts.append(Vector2(x, y0 + sin(_time * (0.8 + row * 0.3) + k * 0.6 + row) * 10.0))
		pts.append(view)
		draw_colored_polygon(pts, color)
		for k in 20:
			var x := fmod(k * 97.0 + _time * (20.0 + row * 10.0), view.x)
			var y := y0 + sin(_time * (0.8 + row * 0.3) + x / view.x * 40.0 * 0.6 + row) * 10.0
			draw_arc(Vector2(x, y + 6), 10.0, PI * 1.15, PI * 1.85, 6, Color(0.9, 0.25, 0.3, 0.35), 2.0)

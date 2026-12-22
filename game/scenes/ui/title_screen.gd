# Author: Karl Bien Madrid
extends Control
## The title screen: the Bakunawa's moon, the game's name, and Play, Settings,
## Credits and Quit. The first time you play, a short story is told first.

const HUB_SCENE := "res://scenes/hub/hub.tscn"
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
	get_tree().change_scene_to_file(HUB_SCENE)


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
	# The corrupted Bakunawa looms behind the moon.
	var serpent := TextureRect.new()
	serpent.texture = load("res://art/enemies/bakunawa.png")
	serpent.set_anchors_preset(Control.PRESET_CENTER_TOP)
	serpent.position = Vector2(150, 20)
	serpent.size = Vector2(330, 470)
	serpent.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	serpent.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	serpent.modulate = Color(1, 1, 1, 0.55)
	serpent.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(serpent)
	var title := Label.new()
	title.text = "ALAMAT"
	title.set_anchors_preset(Control.PRESET_CENTER_TOP)
	title.position = Vector2(-300, 250)
	title.size = Vector2(600, 90)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_size_override("font_size", 84)
	title.add_theme_color_override("font_color", Color(1, 0.85, 0.45))
	title.add_theme_color_override("font_outline_color", Color(0.15, 0.05, 0.1))
	title.add_theme_constant_override("outline_size", 14)
	add_child(title)
	var subtitle := Label.new()
	subtitle.text = "Gabi ng Bakunawa"
	subtitle.set_anchors_preset(Control.PRESET_CENTER_TOP)
	subtitle.position = Vector2(-300, 346)
	subtitle.size = Vector2(600, 40)
	subtitle.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	subtitle.add_theme_font_size_override("font_size", 28)
	subtitle.add_theme_color_override("font_color", Color(0.85, 0.8, 1.0))
	add_child(subtitle)
	_buttons = VBoxContainer.new()
	_buttons.set_anchors_preset(Control.PRESET_CENTER_TOP)
	_buttons.position = Vector2(-130, 410)
	_buttons.size = Vector2(260, 0)
	_buttons.add_theme_constant_override("separation", 10)
	add_child(_buttons)
	_add_button("Play", play)
	_add_button("Settings", func() -> void: _settings.open())
	_add_button("Credits", _show_credits)
	if not OS.has_feature("web"):
		_add_button("Quit", func() -> void: get_tree().quit())
	_buttons.get_child(0).grab_focus()
	_story_label = Label.new()
	_story_label.set_anchors_preset(Control.PRESET_FULL_RECT)
	_story_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_story_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_story_label.offset_top = 300
	_story_label.add_theme_font_size_override("font_size", 26)
	_story_label.add_theme_color_override("font_outline_color", Color.BLACK)
	_story_label.add_theme_constant_override("outline_size", 8)
	_story_label.hide()
	add_child(_story_label)
	_hint = Label.new()
	_hint.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	_hint.position = Vector2(-400, -50)
	_hint.size = Vector2(800, 30)
	_hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_hint.add_theme_font_size_override("font_size", 16)
	_hint.modulate = Color(1, 1, 1, 0.6)
	_hint.text = SUBTITLE_HINT
	add_child(_hint)


func _add_button(text: String, action: Callable) -> void:
	var button := Button.new()
	button.text = text
	button.custom_minimum_size = Vector2(260, 50)
	button.add_theme_font_size_override("font_size", 22)
	button.pressed.connect(action)
	button.focus_entered.connect(func() -> void: Fx.play("click", 0.05, -12.0))
	_buttons.add_child(button)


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
	draw_rect(Rect2(Vector2.ZERO, view), Color("0d0a14"))
	for star in _stars:
		var twinkle := 0.5 + 0.5 * sin(_time * star.z * 2.0 + star.x * 40.0)
		draw_circle(Vector2(star.x * view.x, star.y * view.y * 0.8), star.z, Color(1, 1, 1, 0.3 + 0.5 * twinkle))
	# The last moon, with the Bakunawa's shadow creeping across it.
	var moon := Vector2(view.x / 2.0, 150)
	draw_circle(moon, 110.0, Color(0.95, 0.9, 0.75, 0.08))
	draw_circle(moon, 80.0, Color(0.96, 0.92, 0.78))
	draw_circle(moon + Vector2(-22, -14), 14.0, Color(0.88, 0.84, 0.7))
	draw_circle(moon + Vector2(18, 20), 9.0, Color(0.88, 0.84, 0.7))
	var bite := 40.0 + 15.0 * sin(_time * 0.4)
	draw_circle(moon + Vector2(bite, -6), 78.0, Color("0d0a14"))
	# Serpent coils on the horizon.
	for i in 30:
		var x := view.x * (i / 29.0)
		var y := view.y - 90.0 + sin(_time * 0.8 + i * 0.5) * 18.0
		draw_circle(Vector2(x, y), 34.0 + sin(i * 0.7) * 8.0, Color(0.12, 0.16, 0.3))
		draw_arc(Vector2(x, y), 30.0, PI * 1.1, PI * 1.9, 8, Color(0.9, 0.15, 0.25, 0.5), 2.0)

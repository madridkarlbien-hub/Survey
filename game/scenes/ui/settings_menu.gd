# Author: Karl Bien Madrid
class_name SettingsMenu
extends CanvasLayer
## Sound, music, screen shake and fullscreen. Saved right away. Pauses while open.

signal closed

var _sfx: HSlider
var _music: HSlider
var _shake: CheckButton
var _fullscreen: CheckButton
var _low: CheckButton


func _ready() -> void:
	layer = 12
	process_mode = Node.PROCESS_MODE_ALWAYS
	_build()
	hide()


func open() -> void:
	_sfx.value = SaveData.sfx_volume
	_music.value = SaveData.music_volume
	_shake.button_pressed = SaveData.screen_shake
	_fullscreen.button_pressed = DisplayServer.window_get_mode() == DisplayServer.WINDOW_MODE_FULLSCREEN
	_low.button_pressed = SaveData.low_effects
	get_tree().paused = true
	show()
	_sfx.grab_focus()


func close() -> void:
	SaveData.save_game()
	hide()
	closed.emit()


func _build() -> void:
	var dim := ColorRect.new()
	dim.color = Color(0, 0, 0, 0.7)
	dim.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(dim)
	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(center)
	var panel := PanelContainer.new()
	center.add_child(panel)
	var margin := MarginContainer.new()
	for side in ["left", "right", "top", "bottom"]:
		margin.add_theme_constant_override("margin_" + side, 24)
	panel.add_child(margin)
	var layout := VBoxContainer.new()
	layout.add_theme_constant_override("separation", 14)
	layout.custom_minimum_size = Vector2(440, 0)
	margin.add_child(layout)
	var title := Label.new()
	title.text = "Settings"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_size_override("font_size", 30)
	title.add_theme_color_override("font_color", Color(1, 0.85, 0.45))
	layout.add_child(title)
	_sfx = _slider(layout, "Sound effects", func(value: float) -> void:
		SaveData.sfx_volume = value
		Fx.play("click"))
	_music = _slider(layout, "Music", func(value: float) -> void:
		SaveData.music_volume = value
		Fx.apply_volumes())
	_shake = CheckButton.new()
	_shake.text = "Screen shake"
	_shake.add_theme_font_size_override("font_size", 18)
	_shake.toggled.connect(func(on: bool) -> void: SaveData.screen_shake = on)
	layout.add_child(_shake)
	_fullscreen = CheckButton.new()
	_fullscreen.text = "Fullscreen"
	_fullscreen.add_theme_font_size_override("font_size", 18)
	_fullscreen.toggled.connect(func(on: bool) -> void:
		DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_FULLSCREEN if on else DisplayServer.WINDOW_MODE_WINDOWED))
	layout.add_child(_fullscreen)
	_low = CheckButton.new()
	_low.text = "Low effects (faster on phones; applies to the next room)"
	_low.add_theme_font_size_override("font_size", 18)
	_low.toggled.connect(func(on: bool) -> void: SaveData.low_effects = on)
	layout.add_child(_low)
	var controls := Label.new()
	controls.text = "Move: WASD / arrows / left stick\nDash: Space or Shift / B\nSpecial: Q or F / Y\nInteract: E / A      Pause: Esc or P / Start"
	controls.add_theme_font_size_override("font_size", 15)
	controls.modulate = Color(1, 1, 1, 0.75)
	layout.add_child(controls)
	var back := Button.new()
	back.text = "Back"
	back.add_theme_font_size_override("font_size", 18)
	back.pressed.connect(close)
	layout.add_child(back)


func _slider(parent: Container, label_text: String, on_change: Callable) -> HSlider:
	var label := Label.new()
	label.text = label_text
	label.add_theme_font_size_override("font_size", 18)
	parent.add_child(label)
	var slider := HSlider.new()
	slider.min_value = 0.0
	slider.max_value = 1.0
	slider.step = 0.05
	slider.custom_minimum_size = Vector2(400, 28)
	slider.value_changed.connect(on_change)
	parent.add_child(slider)
	return slider


func _unhandled_input(event: InputEvent) -> void:
	if visible and event.is_action_pressed("ui_cancel"):
		get_viewport().set_input_as_handled()
		close()

# Author: Karl Bien Madrid
class_name ChoiceMenu
extends CanvasLayer
## A pop-up list of choices that pauses the game: the sari-sari store, springs,
## mystery events, relic picks, the Lagim choice and the end-of-run summary.
## Each option is {"text": String, "detail": String, "enabled": bool,
## "pick": Callable, "keep_open": bool}. Mouse, keyboard, gamepad or touch.

signal closed

## The options currently shown (tests and the bot read these).
var options: Array[Dictionary] = []
var can_leave := true

var _title: Label
var _subtitle: Label
var _list: VBoxContainer
var _leave: Button
var _detail: Label


func _ready() -> void:
	layer = 11
	process_mode = Node.PROCESS_MODE_ALWAYS
	_build()
	hide()


## Show the menu. `leave_text` empty = the player must pick an option.
func open(title: String, subtitle: String, new_options: Array[Dictionary], leave_text := "Leave (Esc)") -> void:
	_title.text = title
	_subtitle.text = subtitle
	_subtitle.visible = subtitle != ""
	can_leave = leave_text != ""
	_leave.text = leave_text
	_leave.visible = can_leave
	set_options(new_options)
	get_tree().paused = true
	show()
	_focus_first()


## Replace the options while open (e.g. after buying something).
func set_options(new_options: Array[Dictionary]) -> void:
	options = new_options
	for old in _list.get_children():
		_list.remove_child(old)
		old.queue_free()
	for i in options.size():
		var option := options[i]
		var button := Button.new()
		button.text = "%d.  %s" % [i + 1, option.get("text", "")]
		button.disabled = not option.get("enabled", true)
		button.custom_minimum_size = Vector2(680, 58)
		button.alignment = HORIZONTAL_ALIGNMENT_LEFT
		button.add_theme_font_size_override("font_size", 19)
		if option.has("color"):
			button.add_theme_color_override("font_color", option.color)
		button.pressed.connect(pick.bind(i))
		button.focus_entered.connect(_show_detail.bind(i))
		button.mouse_entered.connect(_show_detail.bind(i))
		_list.add_child(button)
	_detail.text = ""
	if visible:
		_focus_first()


func pick(index: int) -> void:
	if index < 0 or index >= options.size() or not options[index].get("enabled", true):
		return
	var option := options[index]
	Fx.play("select")
	if not option.get("keep_open", false):
		close()
	var action: Callable = option.get("pick", Callable())
	if action.is_valid():
		action.call()


func close() -> void:
	if not visible:
		return
	hide()
	get_tree().paused = false
	closed.emit()


func _focus_first() -> void:
	for child in _list.get_children():
		if not (child as Button).disabled:
			(child as Button).grab_focus()
			return
	if can_leave:
		_leave.grab_focus()


func _show_detail(index: int) -> void:
	if index < options.size():
		_detail.text = options[index].get("detail", "")


func _build() -> void:
	var dim := ColorRect.new()
	dim.color = Color(0, 0, 0, 0.65)
	dim.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(dim)
	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(center)
	var panel := PanelContainer.new()
	center.add_child(panel)
	var margin := MarginContainer.new()
	for side in ["left", "right", "top", "bottom"]:
		margin.add_theme_constant_override("margin_" + side, 22)
	panel.add_child(margin)
	var layout := VBoxContainer.new()
	layout.add_theme_constant_override("separation", 10)
	margin.add_child(layout)
	_title = Label.new()
	_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_title.add_theme_font_size_override("font_size", 30)
	_title.add_theme_color_override("font_color", Color(1, 0.85, 0.45))
	layout.add_child(_title)
	_subtitle = Label.new()
	_subtitle.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_subtitle.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_subtitle.custom_minimum_size = Vector2(680, 0)
	_subtitle.add_theme_font_size_override("font_size", 18)
	_subtitle.modulate = Color(1, 1, 1, 0.85)
	layout.add_child(_subtitle)
	_list = VBoxContainer.new()
	_list.add_theme_constant_override("separation", 6)
	layout.add_child(_list)
	_detail = Label.new()
	_detail.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_detail.custom_minimum_size = Vector2(680, 48)
	_detail.add_theme_font_size_override("font_size", 16)
	_detail.modulate = Color(0.9, 0.9, 1.0)
	layout.add_child(_detail)
	_leave = Button.new()
	_leave.add_theme_font_size_override("font_size", 18)
	_leave.pressed.connect(close)
	layout.add_child(_leave)


func _unhandled_input(event: InputEvent) -> void:
	if not visible:
		return
	if event.is_action_pressed("ui_cancel") and can_leave:
		get_viewport().set_input_as_handled()
		close()
		return
	var key := event as InputEventKey
	if key and key.pressed and not key.echo:
		var index := key.keycode - KEY_1
		if index >= 0 and index < options.size():
			get_viewport().set_input_as_handled()
			pick(index)

# Author: Karl Bien Madrid
class_name PauseMenu
extends Node
## Pause with Esc, P or Start (when no other menu is open): resume, settings,
## or leave (abandon the run in a fight, back to the title in the hub).

const TITLE_SCENE := "res://scenes/ui/title_screen.tscn"

## The other menus of this scene; pausing waits until none of them is open.
var blocking_menus: Array[CanvasLayer] = []
## Called to leave (abandon the run or go to the title).
var leave_text := "Abandon run"
var on_leave: Callable

var _menu: ChoiceMenu
var _settings: SettingsMenu


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_menu = ChoiceMenu.new()
	add_child(_menu)
	_settings = SettingsMenu.new()
	add_child(_settings)
	_settings.closed.connect(open)


func _unhandled_input(event: InputEvent) -> void:
	if not event.is_action_pressed("pause") or _menu.visible or _settings.visible:
		return
	for menu in blocking_menus:
		if is_instance_valid(menu) and menu.visible:
			return
	get_viewport().set_input_as_handled()
	open()


func open() -> void:
	_menu.open("Paused", "", [
		{"text": "Resume", "pick": func() -> void: pass},
		{"text": "Settings", "pick": func() -> void: _settings.open()},
		{"text": leave_text, "detail": "Your Diwa is kept.", "pick": func() -> void:
			get_tree().paused = false
			if on_leave.is_valid():
				on_leave.call()},
	], "Resume (Esc)")


func is_open() -> bool:
	return _menu.visible or _settings.visible

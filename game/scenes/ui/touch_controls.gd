# Author: Karl Bien Madrid
class_name TouchControls
extends CanvasLayer
## On-screen controls for phones and tablets: a floating joystick on the left
## half of the screen, and Dash / Special (and Interact, in the hub) buttons on
## the right. Hidden on devices without a touchscreen.

const STICK_RADIUS := 70.0
const MOVE_ACTIONS := ["move_left", "move_right", "move_up", "move_down"]

## Show the Interact button (the hub turns it on near the shrine or altar).
var show_interact := false
## Show the controls even without a touchscreen (for testing).
var force_visible := false

var _pad: Control
var _stick_touch := -1
var _stick_origin := Vector2.ZERO
var _stick_at := Vector2.ZERO
var _button_touches := {}


func _ready() -> void:
	layer = 8
	visible = force_visible or DisplayServer.is_touchscreen_available()
	_pad = Control.new()
	_pad.set_anchors_preset(Control.PRESET_FULL_RECT)
	_pad.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_pad.draw.connect(_draw_pad)
	add_child(_pad)


func _process(_delta: float) -> void:
	if visible:
		_pad.queue_redraw()


func _buttons() -> Array[Dictionary]:
	var size := _pad.size
	var list: Array[Dictionary] = [
		{"action": "dash", "label": "DASH", "at": Vector2(size.x - 110, size.y - 120), "r": 60.0},
		{"action": "special", "label": "SPECIAL", "at": Vector2(size.x - 235, size.y - 70), "r": 46.0},
	]
	if show_interact:
		list.append({"action": "interact", "label": "E", "at": Vector2(size.x - 110, size.y - 260), "r": 44.0})
	return list


func _input(event: InputEvent) -> void:
	if not visible:
		return
	if event is InputEventScreenTouch:
		if event.pressed:
			for button in _buttons():
				if event.position.distance_to(button.at) <= button.r * 1.25:
					_button_touches[event.index] = button.action
					_send(button.action, true)
					return
			if event.position.x < _pad.size.x * 0.5 and _stick_touch == -1:
				_stick_touch = event.index
				_stick_origin = event.position
				_stick_at = event.position
		else:
			if event.index == _stick_touch:
				_stick_touch = -1
				for action in MOVE_ACTIONS:
					Input.action_release(action)
			if _button_touches.has(event.index):
				_send(_button_touches[event.index], false)
				_button_touches.erase(event.index)
	elif event is InputEventScreenDrag and event.index == _stick_touch:
		_stick_at = event.position
		var pushed := (_stick_at - _stick_origin) / STICK_RADIUS
		if pushed.length() > 1.0:
			pushed = pushed.normalized()
		_set_strength("move_right", pushed.x)
		_set_strength("move_left", -pushed.x)
		_set_strength("move_down", pushed.y)
		_set_strength("move_up", -pushed.y)


func _set_strength(action: String, amount: float) -> void:
	if amount > 0.05:
		Input.action_press(action, amount)
	else:
		Input.action_release(action)


func _send(action: String, pressed: bool) -> void:
	# A real input event, so scripts listening for the action (like the hub's
	# "interact") hear it too.
	var press := InputEventAction.new()
	press.action = action
	press.pressed = pressed
	Input.parse_input_event(press)


func _draw_pad() -> void:
	var font := ThemeDB.fallback_font
	var base := _stick_origin if _stick_touch != -1 else Vector2(150, _pad.size.y - 150)
	var knob := _stick_at if _stick_touch != -1 else base
	if knob.distance_to(base) > STICK_RADIUS:
		knob = base + (knob - base).normalized() * STICK_RADIUS
	_pad.draw_circle(base, STICK_RADIUS, Color(1, 1, 1, 0.1))
	_pad.draw_arc(base, STICK_RADIUS, 0.0, TAU, 40, Color(1, 1, 1, 0.3), 2.0)
	_pad.draw_circle(knob, 30.0, Color(1, 1, 1, 0.35))
	for button in _buttons():
		var held: bool = button.action in _button_touches.values()
		_pad.draw_circle(button.at, button.r, Color(1, 0.85, 0.45, 0.45 if held else 0.22))
		_pad.draw_arc(button.at, button.r, 0.0, TAU, 40, Color(1, 0.85, 0.45, 0.7), 2.0)
		var width := font.get_string_size(button.label, HORIZONTAL_ALIGNMENT_LEFT, -1, 16).x
		_pad.draw_string(font, button.at + Vector2(-width / 2.0, 6), button.label, HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color(1, 1, 1, 0.9))

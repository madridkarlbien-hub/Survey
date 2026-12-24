# Author: Karl Bien Madrid
class_name CardMenu3D
extends CanvasLayer
## A pick-one-card screen for the 3D run: a dimmed backdrop, a title, a row of
## illustrated cards (`ChoiceCard`), and optional buttons (reroll, leave).
## Pauses the game while open. Keys 1-4 pick a card. Also shows the end-of-run
## results.

signal closed
signal opened
## B (gamepad) or Esc while open. Screens that may be left this way (the
## hub's menus) connect it; run menus (level-up, store) ignore it.
signal cancelled

var _dim: ColorRect
var _box: VBoxContainer
var _title: Label
var _subtitle: Label
var _row: HBoxContainer
var _buttons: HBoxContainer
var _cards: Array = [] # [ChoiceCard, id]
var _on_pick: Callable
var _keep_open := false
var _title_font: Font = preload("res://fonts/AlegreyaSC-Bold.ttf")
var _body_font: Font = preload("res://fonts/AlegreyaSans-Regular.ttf")


func _ready() -> void:
	layer = 20
	process_mode = Node.PROCESS_MODE_ALWAYS
	_dim = ColorRect.new()
	_dim.color = Color(0.02, 0.01, 0.04, 0.72)
	_dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(_dim)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(center)
	_box = VBoxContainer.new()
	_box.alignment = BoxContainer.ALIGNMENT_CENTER
	_box.add_theme_constant_override("separation", 14)
	center.add_child(_box)
	_title = _label(_title_font, 40, Color(1.0, 0.86, 0.55))
	_subtitle = _label(_body_font, 20, Color(0.92, 0.88, 0.8))
	_box.add_child(_title)
	_box.add_child(_subtitle)
	# Room for the rarity ribbons that sit on the cards' top edges.
	var gap := Control.new()
	gap.custom_minimum_size = Vector2(0, 8)
	_box.add_child(gap)
	_row = HBoxContainer.new()
	_row.alignment = BoxContainer.ALIGNMENT_CENTER
	_row.add_theme_constant_override("separation", 22)
	_box.add_child(_row)
	_buttons = HBoxContainer.new()
	_buttons.alignment = BoxContainer.ALIGNMENT_CENTER
	_buttons.add_theme_constant_override("separation", 18)
	_box.add_child(_buttons)
	visible = false


func _label(font: Font, size: int, color: Color) -> Label:
	var label := Label.new()
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.add_theme_font_override("font", font)
	label.add_theme_font_size_override("font_size", size)
	label.add_theme_color_override("font_color", color)
	label.add_theme_color_override("font_outline_color", Color(0, 0, 0))
	label.add_theme_constant_override("outline_size", 6)
	return label


func is_open() -> bool:
	return visible


## cards: Array of Dictionaries {id, title, tag, body, icon, color, tier, price?, locked?}.
## on_pick(id) is called when a card is chosen. With keep_open the menu stays
## (for the store) and the caller refreshes it with `refresh_cards`.
func open(title: String, subtitle: String, cards: Array, on_pick: Callable, keep_open := false) -> void:
	_title.text = title
	_subtitle.text = subtitle
	_subtitle.visible = subtitle != ""
	_on_pick = on_pick
	_keep_open = keep_open
	_clear_buttons()
	refresh_cards(cards)
	visible = true
	get_tree().paused = true
	opened.emit()


func refresh_cards(cards: Array) -> void:
	# Keep the same card selected after a purchase (gamepad / keyboard).
	var keep := 0
	for i in _cards.size():
		if (_cards[i][0] as Control).has_focus():
			keep = i
	for child in _row.get_children():
		child.queue_free()
	_cards.clear()
	var size := Vector2(240, 330) if cards.size() <= 4 else Vector2(200, 300)
	for i in cards.size():
		var info: Dictionary = cards[i]
		var card := ChoiceCard.new()
		card.card_size = size
		card.setup(info.get("title", ""), info.get("tag", ""), info.get("body", ""), info.get("icon", "star"), info.get("color", Color(1, 0.85, 0.45)), info.get("tier", 0))
		card.frame = info.get("frame", Color(0, 0, 0, 0))
		card.locked = info.get("locked", false)
		card.hotkey = str(i + 1) if i < 5 else ""
		card.ribbon = info.get("ribbon", _ribbon(info))
		card.disabled = info.get("locked", false)
		var id: String = info["id"]
		card.pressed.connect(func() -> void: _pick(id))
		card.mouse_entered.connect(func() -> void: Fx.play("hover", 0.06, -6.0))
		_row.add_child(card)
		card.deal(0.06 * i)
		_cards.append([card, id])
	if not _cards.is_empty():
		(_cards[mini(keep, _cards.size() - 1)][0] as Control).call_deferred("grab_focus")


## Rarity ribbon for cards with a rarity frame (level-up cards).
static func _ribbon(info: Dictionary) -> String:
	var frame: Color = info.get("frame", Color(0, 0, 0, 0))
	if frame.a <= 0.0:
		return ""
	match int(info.get("tier", 0)):
		1:
			return "Rare"
		2:
			return "Epic"
		3:
			return "Evolution"
	return ""


func add_button(text: String, action: Callable) -> Button:
	var button := Button.new()
	button.text = text
	button.custom_minimum_size = Vector2(200, 48)
	button.add_theme_font_override("font", _title_font)
	button.add_theme_font_size_override("font_size", 22)
	button.pressed.connect(action)
	_buttons.add_child(button)
	# Menus with only buttons (like the gate) still work from the keyboard.
	if _cards.is_empty() and _buttons.get_child_count() == 1:
		button.call_deferred("grab_focus")
	return button


func _clear_buttons() -> void:
	for child in _buttons.get_children():
		child.queue_free()


func _pick(id: String) -> void:
	if not visible:
		return
	Fx.play("select", 0.04, -3.0)
	if not _keep_open:
		close()
	_on_pick.call(id)


func close() -> void:
	visible = false
	get_tree().paused = false
	for child in _row.get_children():
		child.queue_free()
	_cards.clear()
	_clear_buttons()
	closed.emit()


func _unhandled_input(event: InputEvent) -> void:
	if not visible:
		return
	if (event.is_action_pressed("ui_cancel") or event.is_action_pressed("pause")) and cancelled.get_connections().size() > 0:
		get_viewport().set_input_as_handled()
		if event is InputEventJoypadButton: # B is also "dash": after this frame
			cancelled.emit.call_deferred()
		else:
			cancelled.emit()
		return
	if not (event is InputEventKey) or not event.pressed:
		return
	var key := (event as InputEventKey).keycode
	if key >= KEY_1 and key <= KEY_5:
		var i := key - KEY_1
		if i < _cards.size() and not (_cards[i][0] as ChoiceCard).disabled:
			get_viewport().set_input_as_handled()
			_pick(_cards[i][1])

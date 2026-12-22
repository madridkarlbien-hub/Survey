# Author: Karl Bien Madrid
class_name HeroMenu
extends CanvasLayer
## The Altar of Heroes: pick which folklore hero to play, or unlock one with
## Diwa. Pauses the hub while open. Mouse, keyboard, gamepad or touch.

signal hero_chosen

const HERO_KEYS := ["tikbalang", "kapre", "diwata", "tyanak", "manananggal", "white_lady", "nuno_sa_punso", "berberoka"]

var heroes: Array[CharacterData] = []

var _buttons: Array[Button] = []
var _detail: Label
var _title: Label


func _ready() -> void:
	layer = 10
	process_mode = Node.PROCESS_MODE_ALWAYS
	for key in HERO_KEYS:
		heroes.append(load(SaveData.HERO_DIR + key + ".tres"))
	_build()
	hide()


func open() -> void:
	get_tree().paused = true
	_refresh()
	show()
	var current := HERO_KEYS.find(SaveData.selected_hero)
	_buttons[maxi(current, 0)].grab_focus()


func close() -> void:
	hide()
	get_tree().paused = false


## Pick (or unlock, then pick) the hero at `index`. Returns true if it's now selected.
func choose(index: int) -> bool:
	var hero := heroes[index]
	if not SaveData.is_hero_unlocked(hero):
		if not SaveData.unlock_hero(hero):
			Fx.play("hurt", 0.0, -10.0)
			_show_detail(index)
			return false
		Fx.play("relic")
	SaveData.selected_hero = HERO_KEYS[index]
	SaveData.save_game()
	Fx.play("select")
	close()
	hero_chosen.emit()
	return true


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
		margin.add_theme_constant_override("margin_" + side, 20)
	panel.add_child(margin)
	var layout := VBoxContainer.new()
	layout.add_theme_constant_override("separation", 12)
	margin.add_child(layout)
	_title = Label.new()
	_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_title.add_theme_font_size_override("font_size", 28)
	_title.add_theme_color_override("font_color", Color(1, 0.85, 0.45))
	layout.add_child(_title)
	var grid := GridContainer.new()
	grid.columns = 4
	grid.add_theme_constant_override("h_separation", 10)
	grid.add_theme_constant_override("v_separation", 10)
	layout.add_child(grid)
	for i in heroes.size():
		var button := Button.new()
		button.custom_minimum_size = Vector2(190, 150)
		button.icon = heroes[i].sprite
		button.expand_icon = true
		button.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
		button.vertical_icon_alignment = VERTICAL_ALIGNMENT_TOP
		button.add_theme_font_size_override("font_size", 16)
		button.pressed.connect(choose.bind(i))
		button.focus_entered.connect(_show_detail.bind(i))
		button.mouse_entered.connect(_show_detail.bind(i))
		grid.add_child(button)
		_buttons.append(button)
	_detail = Label.new()
	_detail.custom_minimum_size = Vector2(790, 96)
	_detail.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_detail.add_theme_font_size_override("font_size", 17)
	layout.add_child(_detail)
	var leave := Button.new()
	leave.text = "Leave (Esc)"
	leave.add_theme_font_size_override("font_size", 18)
	leave.pressed.connect(close)
	layout.add_child(leave)


func _refresh() -> void:
	_title.text = "Dambana ng mga Bayani  -  Altar of Heroes      Diwa: %d" % SaveData.diwa
	for i in heroes.size():
		var hero := heroes[i]
		var unlocked := SaveData.is_hero_unlocked(hero)
		var picked: bool = HERO_KEYS[i] == SaveData.selected_hero
		_buttons[i].text = hero.display_name + ("  (playing)" if picked else "") if unlocked \
				else "%s  -  %d Diwa" % [hero.display_name, hero.unlock_cost]
		_buttons[i].modulate = Color.WHITE if unlocked else Color(0.55, 0.55, 0.65)


func _show_detail(index: int) -> void:
	var hero := heroes[index]
	var lock := "" if SaveData.is_hero_unlocked(hero) else "\nLocked: costs %d Diwa (you have %d)." % [hero.unlock_cost, SaveData.diwa]
	_detail.text = "%s, %s. %s\nSpecial - %s: %s%s" % [hero.display_name, hero.title, hero.description,
			hero.special_name, hero.special_description, lock]


func _unhandled_input(event: InputEvent) -> void:
	if visible and event.is_action_pressed("ui_cancel"):
		get_viewport().set_input_as_handled()
		close()

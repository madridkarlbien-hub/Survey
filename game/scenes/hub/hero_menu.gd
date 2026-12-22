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
var _grid: GridContainer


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
	dim.color = Color(0.03, 0.02, 0.06, 0.8)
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
	_title.theme_type_variation = &"TitleLabel"
	_title.add_theme_font_size_override("font_size", 28)
	layout.add_child(_title)
	_grid = GridContainer.new()
	_grid.columns = 4
	_grid.add_theme_constant_override("h_separation", 18)
	_grid.add_theme_constant_override("v_separation", 16)
	layout.add_child(_grid)
	_detail = Label.new()
	_detail.custom_minimum_size = Vector2(820, 96)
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
	for old in _grid.get_children():
		_grid.remove_child(old)
		old.queue_free()
	_buttons.clear()
	for i in heroes.size():
		var hero := heroes[i]
		var unlocked := SaveData.is_hero_unlocked(hero)
		var picked: bool = HERO_KEYS[i] == SaveData.selected_hero
		var card := ChoiceCard.new()
		card.card_size = Vector2(190, 212)
		card.portrait = hero.sprite
		card.locked = not unlocked
		var tag := "Playing" if picked else hero.title if unlocked else "%d Diwa to free" % hero.unlock_cost
		var color := Color(1, 0.85, 0.45) if picked else hero.color if unlocked else Color(0.55, 0.5, 0.65)
		card.setup(hero.display_name, tag, "", "", color, 2 if picked else 0)
		card.pressed.connect(choose.bind(i))
		card.focus_entered.connect(_show_detail.bind(i))
		card.mouse_entered.connect(_show_detail.bind(i))
		_grid.add_child(card)
		card.deal(0.03 * i)
		_buttons.append(card)


func _show_detail(index: int) -> void:
	var hero := heroes[index]
	var lock := "" if SaveData.is_hero_unlocked(hero) else "\nLocked: costs %d Diwa (you have %d)." % [hero.unlock_cost, SaveData.diwa]
	_detail.text = "%s, %s. %s\nSpecial - %s: %s%s" % [hero.display_name, hero.title, hero.description,
			hero.special_name, hero.special_description, lock]


func _unhandled_input(event: InputEvent) -> void:
	if visible and event.is_action_pressed("ui_cancel"):
		get_viewport().set_input_as_handled()
		close()

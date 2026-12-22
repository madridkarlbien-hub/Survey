# Author: Karl Bien Madrid
class_name LevelUpMenu
extends CanvasLayer
## Pauses the game and offers a choice: upgrades on level-up or an Upgrade
## reward, or a deity's boons on a Boon reward. Picks queue up if several
## happen at once. Choose with the mouse, arrow keys + Enter, a gamepad, or 1-3.

const CHOICE_COUNT := 3
const DUOS: DeityData = preload("res://data/deities/duos.tres")
## Chance a duo boon (when you qualify) replaces one of the choices.
const DUO_CHANCE := 0.45
const EPIC_CHANCE := 0.05
const RARE_CHANCE := 0.25
const DUO_COLOR := Color(1, 0.75, 0.3)
const UPGRADE_TITLE_COLOR := Color(1, 0.85, 0.4)

@export var upgrade_pool: UpgradePool

## UpgradeData or BoonData items currently on offer.
var choices: Array[Resource] = []

var _player: Player
## Picks still waiting. Each is {"title": String, "deity": DeityData or null}.
var _queue: Array[Dictionary] = []

@onready var _title: Label = %Title
@onready var _choice_list: HBoxContainer = %Choices
@onready var _emblem: Control = %Emblem
var _emblem_icon := "star"
var _emblem_color := UPGRADE_TITLE_COLOR


func _ready() -> void:
	hide()
	_emblem.draw.connect(func() -> void:
		Icons.medallion(_emblem, _emblem_icon, _emblem.size / 2.0, 34.0, _emblem_color, 1.0))


func connect_player(player: Player) -> void:
	_player = player
	_player.leveled_up.connect(_on_player_leveled_up)


## A free upgrade pick, e.g. from an Upgrade room reward.
func offer_upgrade() -> void:
	_queue_pick("Reward! Choose an upgrade", null)


## A boon pick from this deity. Falls back to an upgrade if you own all its boons.
func offer_boon(deity: DeityData) -> void:
	if _unowned_boons(deity).is_empty() and _available_duos(deity).is_empty():
		offer_upgrade()
	else:
		_queue_pick("%s, deity of %s, offers a blessing" % [deity.display_name, deity.domain.to_lower()], deity)


func choose(index: int) -> void:
	Fx.play("select")
	var choice := choices[index]
	if choice is BoonData:
		_player.add_boon(choice)
	else:
		_player.apply_upgrade(choice)
	_queue.pop_front()
	if _queue.is_empty():
		hide()
		get_tree().paused = false
	else:
		_open()


func _on_player_leveled_up(_new_level: int) -> void:
	_queue_pick("Level up! Choose an upgrade", null)


func _queue_pick(title: String, deity: DeityData) -> void:
	_queue.append({"title": title, "deity": deity})
	if not visible:
		_open()


func _open() -> void:
	get_tree().paused = true
	var pick: Dictionary = _queue[0]
	var deity: DeityData = pick.deity
	Fx.play("relic" if deity else "levelup")
	_title.text = pick.title
	if _queue.size() > 1:
		_title.text += " (%d more after this)" % (_queue.size() - 1)
	_title.add_theme_color_override("font_color", deity.color.lightened(0.2) if deity else UPGRADE_TITLE_COLOR)
	_emblem_icon = deity.icon if deity else "star"
	_emblem_color = deity.color if deity else UPGRADE_TITLE_COLOR
	_emblem.queue_redraw()

	choices.clear()
	if deity:
		choices.append_array(_roll_boons(deity))
	else:
		choices.append_array(upgrade_pool.upgrades.filter(func(upgrade: UpgradeData) -> bool:
			return upgrade.fits(_player.character)))
	if not deity:
		choices.shuffle()
		choices.resize(mini(CHOICE_COUNT, choices.size()))

	for old_button in _choice_list.get_children():
		_choice_list.remove_child(old_button)
		old_button.queue_free()
	for i in choices.size():
		var card := _card_for(choices[i], deity)
		card.pressed.connect(choose.bind(i))
		_choice_list.add_child(card)
		card.deal(0.08 * i)
	show()
	_choice_list.get_child(0).grab_focus()


func _card_for(choice: Resource, deity: DeityData) -> ChoiceCard:
	var card := ChoiceCard.new()
	var boon := choice as BoonData
	if boon:
		var base_name := boon.display_name.split(" (")[0]
		if boon.is_duo():
			return card.setup(base_name, "Duo - " + " + ".join(boon.requires_deities), boon.description, boon.icon, DUO_COLOR, 3)
		var color := deity.color if deity else Color.WHITE
		if boon.rarity > 0:
			color = color.lerp(BoonData.RARITY_COLORS[boon.rarity], 0.5)
		return card.setup(base_name, "%s - %s" % [boon.deity_name, BoonData.RARITY_NAMES[boon.rarity]], boon.description, boon.icon, color, boon.rarity)
	var upgrade := choice as UpgradeData
	var owned: int = _player.upgrade_counts.get(upgrade.display_name, 0)
	return card.setup(upgrade.display_name, "Upgrade" + (" - owned x%d" % owned if owned > 0 else ""), upgrade.description, upgrade.icon, UPGRADE_TITLE_COLOR)


func _unowned_boons(deity: DeityData) -> Array[BoonData]:
	return deity.boons.filter(func(boon: BoonData) -> bool: return _player.get_boon(boon.effect) == null)


## Duo boons this deity takes part in, that you qualify for and don't own yet.
func _available_duos(deity: DeityData) -> Array[BoonData]:
	return DUOS.boons.filter(func(duo: BoonData) -> bool:
		if not deity.display_name in duo.requires_deities or _player.get_boon(duo.effect) != null:
			return false
		return Array(duo.requires_deities).all(func(name: String) -> bool:
			return name == deity.display_name or _has_boon_from(name)))


func _has_boon_from(deity_name: String) -> bool:
	return _player.boons.any(func(boon: BoonData) -> bool: return boon.deity_name == deity_name)


## Up to three of the deity's boons, each at a random rarity, maybe with a duo.
func _roll_boons(deity: DeityData) -> Array[BoonData]:
	var picks := _unowned_boons(deity)
	picks.shuffle()
	picks.resize(mini(CHOICE_COUNT, picks.size()))
	var rolled: Array[BoonData] = []
	for boon in picks:
		var roll := randf()
		rolled.append(boon.with_rarity(2 if roll < EPIC_CHANCE else 1 if roll < EPIC_CHANCE + RARE_CHANCE else 0))
	var duos := _available_duos(deity)
	if not duos.is_empty() and (rolled.is_empty() or randf() < DUO_CHANCE):
		var duo: BoonData = duos.pick_random()
		if rolled.size() >= CHOICE_COUNT:
			rolled[rolled.size() - 1] = duo
		else:
			rolled.append(duo)
	return rolled


func _unhandled_input(event: InputEvent) -> void:
	if not visible:
		return
	var key := event as InputEventKey
	if key and key.pressed and not key.echo:
		var index := key.keycode - KEY_1
		if index >= 0 and index < choices.size():
			get_viewport().set_input_as_handled()
			choose(index)

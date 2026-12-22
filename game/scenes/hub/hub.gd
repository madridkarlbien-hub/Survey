# Author: Karl Bien Madrid
extends Node2D
## Kaluwalhatian, the realm of the gods. A safe place between runs: pick a hero
## at the Altar of Heroes, speak with Bathala at his shrine to buy permanent
## upgrades, then walk through the gate to start a run. Runs return here.

const ARENA_SCENE := "res://scenes/rooms/arena_room.tscn"
const ROOM_SIZE := Vector2(1600, 1000)
const WALL_THICKNESS := 32.0
## How close the player must be to use the shrine or the altar.
const TALK_DISTANCE := 120.0
const STAR_COUNT := 140
const FLOOR_COLOR := Color("1b1630")
const PATTERN_COLOR := Color(1.0, 0.85, 0.4, 0.07)
const WALL_COLOR := Color("4a3d6b")

var _wall_rects: Array[Rect2] = []
var _stars: Array[Vector2] = []
@onready var _touch := TouchControls.new()
@onready var _choice := ChoiceMenu.new()

@onready var _player: Player = $Player
@onready var _bathala: DeityStatue = $Bathala
@onready var _altar: HeroAltar = $Altar
@onready var _gate: RunGate = $RunGate
@onready var _shrine_menu: ShrineMenu = $ShrineMenu
@onready var _hero_menu: HeroMenu = $HeroMenu
@onready var _diwa_label: Label = $HubHUD/Diwa
@onready var _record_label: Label = $HubHUD/Record
@onready var _prompt: Label = $HubHUD/Prompt


func _ready() -> void:
	RunState.end_run()
	Fx.music("hub")
	add_child(_touch)
	add_child(_choice)
	var pause := PauseMenu.new()
	pause.blocking_menus = [_choice, _shrine_menu, _hero_menu]
	pause.leave_text = "Back to the title screen"
	pause.on_leave = func() -> void: get_tree().change_scene_to_file(PauseMenu.TITLE_SCENE)
	add_child(pause)
	_choice.closed.connect(func() -> void: _gate.reset())
	_wall_rects = RoomWalls.build(self, ROOM_SIZE, WALL_THICKNESS)
	RoomWalls.limit_camera(_player.get_node("Camera2D"), ROOM_SIZE, WALL_THICKNESS)
	# No fighting in the realm of the gods.
	var attack := _player.get_node("Attack")
	attack.process_mode = Node.PROCESS_MODE_DISABLED
	attack.hide()
	_gate.entered.connect(_on_gate_entered)
	# The hub is paused while a menu is open, so hide the prompt right away.
	_shrine_menu.visibility_changed.connect(func() -> void: _prompt.visible = false)
	_hero_menu.visibility_changed.connect(func() -> void: _prompt.visible = false)
	_hero_menu.hero_chosen.connect(_on_hero_chosen)
	_bathala.greeting = _bathala_greeting()
	var tint := CanvasModulate.new()
	tint.color = Color(0.8, 0.78, 0.95)
	add_child(tint)
	# Fixed seed, so the stars are in the same place every visit.
	var rng := RandomNumberGenerator.new()
	rng.seed = 7
	for i in STAR_COUNT:
		_stars.append(Vector2(rng.randf_range(-0.5, 0.5), rng.randf_range(-0.5, 0.5)) * ROOM_SIZE)
	queue_redraw()


func _process(_delta: float) -> void:
	var nearby := nearby_interaction()
	_prompt.visible = nearby != "" and not _shrine_menu.visible and not _hero_menu.visible
	_prompt.text = "Press E to speak with Bathala" if nearby == "shrine" else "Press E to choose your hero"
	_touch.show_interact = _prompt.visible
	_diwa_label.text = "Diwa %d" % SaveData.diwa
	_record_label.text = "Runs %d    Wins %d" % [SaveData.runs, SaveData.wins]


## Bathala's first words depend on how your last run went.
func _bathala_greeting() -> String:
	if SaveData.runs == 0:
		return "Welcome to Kaluwalhatian, child of the old stories. The last moon needs you."
	if SaveData.last_run_won:
		return "The moon shines because of you. But the Bakunawa stirs again... will you face a deeper Lagim?"
	return "You fell, but the night is long. Rise, child. Try again."


## "shrine", "altar" or "" depending on what the player is standing next to.
func nearby_interaction() -> String:
	if _player.global_position.distance_to(_bathala.global_position) <= TALK_DISTANCE:
		return "shrine"
	if _player.global_position.distance_to(_altar.global_position) <= TALK_DISTANCE:
		return "altar"
	return ""


## Kept for tests and the bot.
func is_near_bathala() -> bool:
	return nearby_interaction() == "shrine"


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("interact") and _prompt.visible:
		get_viewport().set_input_as_handled()
		if nearby_interaction() == "shrine":
			_shrine_menu.open()
		else:
			_hero_menu.open()


func _on_hero_chosen() -> void:
	# Rebuild the hub so the player wears the new hero.
	get_tree().reload_current_scene.call_deferred()


func _on_gate_entered() -> void:
	if SaveData.lagim_unlocked <= 0:
		start_run(0)
		return
	var options: Array[Dictionary] = []
	for level in SaveData.lagim_unlocked + 1:
		var detail := "The night as it is." if level == 0 else \
				"Enemies: +%d%% health, +%d%% damage, +%d%% speed." % [level * 20, level * 10, level * 5]
		options.append({"text": "Lagim %d%s" % [level, "  (won)" if level <= SaveData.best_lagim_won else ""],
				"detail": detail, "pick": start_run.bind(level)})
	_choice.open("Choose the night's Lagim", "Win a run to unlock the next level of dread.", options)


func start_run(lagim_level: int) -> void:
	Fx.play("door")
	RunState.start_run(RunState.DEFAULT_RUN, lagim_level)
	get_tree().paused = false
	get_tree().change_scene_to_file.call_deferred(ARENA_SCENE)


func _draw() -> void:
	var half := ROOM_SIZE / 2.0
	draw_rect(Rect2(-half - Vector2.ONE * 200.0, ROOM_SIZE + Vector2.ONE * 400.0), WALL_COLOR.darkened(0.5))
	draw_rect(Rect2(-half, ROOM_SIZE), FLOOR_COLOR)
	# Placeholder art: faint golden rings around the shrine, and scattered stars.
	for ring in range(1, 8):
		draw_arc(_bathala.position, ring * 90.0, 0.0, TAU, 64, PATTERN_COLOR, 2.0)
	for star in _stars:
		draw_circle(star, 1.5, Color(1, 1, 1, 0.5))
	for rect in _wall_rects:
		draw_rect(rect, WALL_COLOR)

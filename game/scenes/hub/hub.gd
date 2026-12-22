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
	# Night-sky marble: big tiles, a golden mandala around Bathala's shrine,
	# inlaid paths to the altar and the gate, stars, and a border of clouds.
	var tile := 100.0
	var x := -half.x
	while x <= half.x:
		draw_line(Vector2(x, -half.y), Vector2(x, half.y), Color(1, 1, 1, 0.035), 2.0)
		x += tile
	var y := -half.y
	while y <= half.y:
		draw_line(Vector2(-half.x, y), Vector2(half.x, y), Color(1, 1, 1, 0.035), 2.0)
		y += tile
	var gold := Color(1.0, 0.82, 0.4)
	var center := _bathala.position
	for ring in [70.0, 150.0, 240.0, 330.0]:
		draw_arc(center, ring, 0.0, TAU, 96, Color(gold, 0.16), 3.0)
	for k in 16:
		var a := TAU * k / 16.0
		draw_line(center + Vector2(cos(a), sin(a)) * 150.0, center + Vector2(cos(a), sin(a)) * 240.0, Color(gold, 0.1), 2.0)
		var tip := center + Vector2(cos(a), sin(a)) * 330.0
		draw_colored_polygon(PackedVector2Array([tip + Vector2(0, -8), tip + Vector2(8, 0), tip + Vector2(0, 8), tip + Vector2(-8, 0)]), Color(gold, 0.25))
	for target in [_altar.position, _gate.position]:
		draw_line(center, target, Color(gold, 0.1), 26.0)
		draw_line(center, target, Color(gold, 0.18), 2.0)
	for star in _stars:
		draw_circle(star, 1.5, Color(1, 1, 1, 0.45))
	for rect in _wall_rects:
		draw_rect(rect, WALL_COLOR.darkened(0.3))
	# Clouds along the edges hide the walls.
	var rng := RandomNumberGenerator.new()
	rng.seed = 11
	for side in 4:
		var length := ROOM_SIZE.x if side < 2 else ROOM_SIZE.y
		var count := int(length / 60.0) + 2
		for k in count:
			var along := -length / 2.0 + k * 60.0
			var out := rng.randf_range(-10, 20)
			var at := Vector2(along, -half.y - out) if side == 0 else Vector2(along, half.y + out) if side == 1 \
					else Vector2(-half.x - out, along) if side == 2 else Vector2(half.x + out, along)
			var r := rng.randf_range(40, 62)
			draw_circle(at + Vector2(4, 8), r, Color(0.08, 0.06, 0.14))
			draw_circle(at, r, Color(0.24, 0.21, 0.38))
			draw_circle(at + Vector2(-r * 0.25, -r * 0.3), r * 0.6, Color(0.32, 0.29, 0.5))
			draw_arc(at + Vector2(-r * 0.25, -r * 0.3), r * 0.6, PI * 1.1, PI * 1.6, 10, Color(0.6, 0.55, 0.85, 0.5), 2.0)

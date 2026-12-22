# Author: Karl Bien Madrid
extends Node
## Dev tool: plays a few seconds of a room with each hero and saves a screenshot
## of each to the folder given after "--" (default: user://hero_preview/).
## Started by tools/hero_preview_launcher.gd under xvfb.

const HEROES := ["tikbalang", "kapre", "diwata", "tyanak", "manananggal", "white_lady", "nuno_sa_punso", "berberoka"]
const SECONDS_PER_HERO := 9.0

var _index := -1
var _frames := 0
var _out_dir := "user://hero_preview/"


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	var args := OS.get_cmdline_user_args()
	if not args.is_empty():
		_out_dir = args[0].trim_suffix("/") + "/"
	DirAccess.make_dir_recursive_absolute(_out_dir)
	get_tree().root.get_node("Fx").muted = true
	var save_data := get_tree().root.get_node("SaveData")
	save_data.save_path = "user://preview_save.json"
	save_data.reset()
	_next()


func _next() -> void:
	_index += 1
	if _index >= HEROES.size():
		get_tree().root.get_node("Fx").shutdown()
		get_tree().quit()
		return
	_frames = 0
	get_tree().root.get_node("SaveData").selected_hero = HEROES[_index]
	get_tree().root.get_node("RunState").start_run()
	get_tree().paused = false
	get_tree().change_scene_to_file("res://scenes/rooms/arena_room.tscn")


func _process(_delta: float) -> void:
	var room := get_tree().current_scene
	if room == null or not room.has_node("Player"):
		return
	_frames += 1
	var player: Player = room.get_node("Player")
	player.health = player.character.max_health
	var menu: LevelUpMenu = room.get_node("LevelUpMenu")
	if menu.visible:
		menu.choose(0)
	# Walk toward enemies, but keep a little distance.
	var nearest: Enemy = player.attack.nearest_enemy(2000.0)
	var direction := Vector2.ZERO
	if nearest:
		var distance := nearest.global_position.distance_to(player.global_position)
		direction = player.global_position.direction_to(nearest.global_position) * (1.0 if distance > 160.0 else -0.4)
	for action in ["move_left", "move_right", "move_up", "move_down"]:
		Input.action_release(action)
	if direction.x < -0.3: Input.action_press("move_left")
	if direction.x > 0.3: Input.action_press("move_right")
	if direction.y < -0.3: Input.action_press("move_up")
	if direction.y > 0.3: Input.action_press("move_down")
	if _frames == int(SECONDS_PER_HERO * 60 * 0.6):
		player.attack.special_meter = 1.0
		player.attack.use_special()
	if _frames == int(SECONDS_PER_HERO * 60 * 0.6) + 12 or _frames == int(SECONDS_PER_HERO * 60):
		_shoot(player, "special" if _frames < int(SECONDS_PER_HERO * 60) else "fight")
	if _frames >= int(SECONDS_PER_HERO * 60):
		_next()


func _shoot(_player: Player, label: String) -> void:
	await RenderingServer.frame_post_draw
	var image := get_viewport().get_texture().get_image()
	image.save_png(_out_dir + "%d_%s_%s.png" % [_index, HEROES[_index], label])

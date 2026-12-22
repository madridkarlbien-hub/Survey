# Author: Karl Bien Madrid
extends Node
## A bot that plays whole runs, for finding bugs, checking balance and taking
## screenshots. It walks toward enemies (backing off when hurt), dashes away
## from danger, uses its special when ready, buys at the store, answers events,
## and picks doors. Started by tools/playtest.gd; options after "--":
##   hero=kapre        hero to play (default: tikbalang; "all" = each hero once)
##   seed=3            random seed
##   runs=2            runs per hero
##   mortal            the bot can die (otherwise it's unbeatable)
##   shots=/some/dir   save screenshots of key moments there (needs a screen)
## Prints one line per room and a summary per run.

const ALL_HEROES := ["tikbalang", "kapre", "diwata", "tyanak", "manananggal", "white_lady", "nuno_sa_punso", "berberoka"]
const FPS := 60.0
## A room taking longer than this is reported as stuck, then skipped.
const ROOM_TIME_LIMIT := 180.0
const DOOR_WALK_LIMIT := 6.0

var _heroes: Array = ["tikbalang"]
var _runs_per_hero := 1
var _mortal := false
var _shots_dir := ""
var _hero_index := 0
var _run_count := 0
var _room: Node
var _room_frames := 0
var _cleared_frames := 0
var _taken := {}
var _busy := false
var _results: Array[String] = []
var _problems: Array[String] = []
var _visited_shop := false
var _stuck_reported := false
var _last_position := Vector2.ZERO
var _still_frames := 0
var _unstick_frames := 0
var _unstick_dir := Vector2.ZERO


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	for arg in OS.get_cmdline_user_args():
		var parts := arg.split("=")
		match parts[0]:
			"hero":
				_heroes = ALL_HEROES if parts[1] == "all" else [parts[1]]
			"seed":
				seed(int(parts[1]))
			"runs":
				_runs_per_hero = int(parts[1])
			"mortal":
				_mortal = true
			"shots":
				_shots_dir = parts[1].trim_suffix("/") + "/"
				DirAccess.make_dir_recursive_absolute(_shots_dir)
	var root := get_tree().root
	root.get_node("Fx").muted = true
	root.get_node("Fx").hitstop_enabled = false
	var save := root.get_node("SaveData")
	save.save_path = "user://bot_save.json"
	save.reset()
	save.unlocked_heroes = ALL_HEROES.duplicate()
	_start_next_run()


func _start_next_run() -> void:
	if _run_count >= _runs_per_hero:
		_run_count = 0
		_hero_index += 1
	if _hero_index >= _heroes.size():
		_finish()
		return
	_run_count += 1
	var root := get_tree().root
	root.get_node("SaveData").selected_hero = _heroes[_hero_index]
	get_tree().paused = false
	get_tree().change_scene_to_file("res://scenes/hub/hub.tscn")
	_room = null


func _process(_delta: float) -> void:
	if _busy:
		return
	var scene := get_tree().current_scene
	if scene == null or not scene.has_node("Player"):
		return
	if scene != _room:
		_room = scene
		_room_frames = 0
		_cleared_frames = 0
		_stuck_reported = false
	_room_frames += 1
	if scene.name == &"Hub":
		_in_hub(scene)
	else:
		_in_room(scene)


func _in_hub(hub: Node) -> void:
	if _room_frames == 20 and _run_count == 1 and _hero_index == 0:
		_shoot_once("01_hub")
	if _room_frames == 30 and _shots_dir != "" and _taken.has("13_victory") and not _taken.has("14_shrine"):
		hub.get_node("ShrineMenu").open()
		_shoot_once("14_shrine")
		return
	if _room_frames == 40:
		get_tree().paused = false
		hub.start_run(0)


func _in_room(room: Node) -> void:
	var player: Player = room.get_node("Player")
	var menu: LevelUpMenu = room.get_node("LevelUpMenu")
	var choice: ChoiceMenu = room.choice_menu
	var seconds := _room_frames / FPS
	if not _mortal and player.health > 0:
		player.health = player.character.max_health
	if _room_frames == 2:
		_room_started(room)
	if menu.visible:
		_pick_upgrade(menu)
		return
	if choice.visible:
		_answer_menu(room, choice)
		return
	if room.state == room.State.FIGHTING:
		_fight(player, seconds)
		if seconds > ROOM_TIME_LIMIT and not _stuck_reported:
			_stuck_reported = true
			var details: Array[String] = []
			for enemy: Enemy in get_tree().get_nodes_in_group("enemies"):
				details.append("%s at %s (%.0f px, act %d, hp %.0f, vel %.0f, detour %.1f, stun %.1f, fear %.1f, spawn %.1f, layer %d)" % [
						enemy.data.display_name, enemy.global_position.round(), enemy.global_position.distance_to(player.global_position),
						enemy._act, enemy.health, enemy.get_real_velocity().length(), enemy._detour_left, enemy._stun_left,
						enemy._fear_left, enemy._spawn_left, enemy.collision_layer])
			details.push_front("PLAYER at %s hp %d untouchable %s vel %.0f" % [player.global_position.round(), player.health,
					player.is_untouchable(), player.get_real_velocity().length()])
			_problems.append("Stuck in %s (room %d) as %s with %d enemies left, spawning done %s: %s" % [room.room.display_name,
					RunState.room_number, player.character.display_name, details.size() - 1, room._spawner.is_finished_spawning(),
					"; ".join(details.slice(0, 7))])
			for enemy: Enemy in get_tree().get_nodes_in_group("enemies"):
				enemy.hurt(1e9)
	elif room.state == room.State.CLEARED:
		_cleared_frames += 1
		if _cleared_frames == 1:
			_log_room(room, player)
		_go_to_door(room, player)
	_maybe_shoot(room, player, seconds)


func _room_started(room: Node) -> void:
	if RunState.is_peaceful_room():
		_visited_shop = _visited_shop or room.feature.kind == "shop"


func _fight(player: Player, seconds: float) -> void:
	var nearest: Enemy = player.attack.nearest_enemy(3000.0)
	var direction := Vector2.ZERO
	if nearest:
		var distance := nearest.global_position.distance_to(player.global_position)
		var melee: bool = player.character.attack_kind in ["pulse", "orbit", "bite", "wave"]
		var hurt := player.health < player.character.max_health * 0.4
		var keep := 260.0 if hurt and not melee else _preferred_range(player)
		direction = player.global_position.direction_to(nearest.global_position)
		if distance < keep * 0.7:
			direction = -direction
		elif distance < keep:
			direction = direction.orthogonal()
		# Don't get cornered: lean back toward the middle of the room near walls.
		var room_half: Vector2 = _room.room.room_size / 2.0
		var edge := Vector2(player.global_position.x / room_half.x, player.global_position.y / room_half.y)
		if absf(edge.x) > 0.8 or absf(edge.y) > 0.8:
			direction = (direction - edge.normalized() * 0.8).normalized()
	direction = _unstick(player, direction)
	var danger := _incoming_danger(player)
	if danger != Vector2.ZERO and player.dash_charges_left > 0:
		direction = danger.orthogonal()
		_tap("dash")
	_walk(direction)
	if player.attack.special_meter >= 1.0:
		_tap("special")


## A human walks around trees; the bot sidesteps when it hasn't moved for a while.
func _unstick(player: Player, direction: Vector2) -> Vector2:
	if _unstick_frames > 0:
		_unstick_frames -= 1
		return _unstick_dir
	if direction != Vector2.ZERO and player.global_position.distance_to(_last_position) < 1.0:
		_still_frames += 1
	else:
		_still_frames = 0
	_last_position = player.global_position
	if _still_frames > 30:
		_still_frames = 0
		_unstick_frames = 40
		_unstick_dir = direction.orthogonal() * (1.0 if randf() < 0.5 else -1.0)
		return _unstick_dir
	return direction


func _preferred_range(player: Player) -> float:
	match player.character.attack_kind:
		"pulse", "orbit", "bite":
			return player.character.attack_radius * 0.85
		"wave":
			return player.character.attack_radius * 0.8
		_:
			return 260.0


## Direction of a projectile or charging enemy about to hit (zero if none).
func _incoming_danger(player: Player) -> Vector2:
	for shot in get_tree().get_nodes_in_group("enemy_projectiles"):
		var offset: Vector2 = player.global_position - shot.global_position
		if offset.length() < 90.0 and shot.velocity.dot(offset) > 0.0:
			return shot.velocity.normalized()
	for enemy: Enemy in get_tree().get_nodes_in_group("enemies"):
		if enemy._act == Enemy.Act.ACTION and enemy.data.behavior in ["charge", "leap"] \
				and enemy.global_position.distance_to(player.global_position) < 140.0:
			return enemy._action_dir
	return Vector2.ZERO


func _go_to_door(room: Node, player: Player) -> void:
	if room.doors.is_empty() or _cleared_frames < 30:
		_walk(Vector2.ZERO)
		return
	var door: Door = _preferred_door(room.doors)
	var direction := player.global_position.direction_to(door.global_position)
	_walk(direction)
	if _cleared_frames > int(DOOR_WALK_LIMIT * FPS):
		player.global_position = door.global_position # blocked by an obstacle: hop over


func _preferred_door(doors: Array[Door]) -> Door:
	var rank := func(door: Door) -> int:
		if door.reward == null:
			return 5
		match door.reward.kind:
			RewardData.Kind.BOON: return 4
			RewardData.Kind.RELIC: return 3
			RewardData.Kind.SHOP: return 3 if RunState.ginto >= 90 else 0
			RewardData.Kind.UPGRADE: return 2
			RewardData.Kind.SPRING: return 2
		return 1
	var best: Door = doors[0]
	for door in doors:
		if rank.call(door) > rank.call(best):
			best = door
	return best


func _pick_upgrade(menu: LevelUpMenu) -> void:
	_busy = true
	if menu.choices[0] is BoonData:
		await _shoot_once("06_boon_menu")
	else:
		await _shoot_once("03_level_up")
	if is_instance_valid(menu) and menu.visible:
		menu.choose(0)
	_busy = false


func _answer_menu(room: Node, choice: ChoiceMenu) -> void:
	_busy = true
	var title: String = choice._title.text
	if title.begins_with("Aling Nena"):
		await _shoot_once("07_shop")
	elif title == "Anting-anting":
		await _shoot_once("08_relic_choice")
	elif title == "Tagumpay!" or title == "Natalo":
		await _shoot_once("13_victory" if title == "Tagumpay!" else "13_defeat")
		_results.append("%s run %d: %s - %s" % [_heroes[_hero_index], _run_count, title,
				choice._subtitle.text.replace("\n", " | ")])
		print(_results[-1])
		get_tree().paused = false
		choice.hide()
		_busy = false
		_start_next_run.call_deferred()
		return
	else:
		await _shoot_once("09_event")
	if not is_instance_valid(choice) or not choice.visible:
		_busy = false
		return
	var picked := false
	for i in choice.options.size():
		if choice.options[i].get("enabled", true):
			choice.pick(i)
			picked = true
			break
	if choice.visible and (not picked or title.begins_with("Aling Nena")):
		if choice.can_leave:
			choice.close()
		elif not picked:
			_problems.append("A menu with no usable choice: " + title)
			choice.close()
	_busy = false


func _maybe_shoot(room: Node, player: Player, seconds: float) -> void:
	if _shots_dir == "":
		return
	if RunState.room_number == 1 and _room_frames == 90:
		_shoot_once("02_first_room")
	if seconds > 5.0 and room.state == room.State.FIGHTING and get_tree().get_node_count_in_group("enemies") >= 8:
		_shoot_once("04_crowd")
	if player.attack.is_special_active(player.character.special_kind) or player.attack.is_stampeding():
		_shoot_once("05_special")
	if room.state == room.State.CLEARED and _cleared_frames == 40 and room.doors.size() >= 2:
		_shoot_once("10_doors")
	if room._is_boss_room and seconds > 6.0:
		var tag: String = ["11_boss_act1", "11_boss_act2", "12_bakunawa"][RunState.act_index] if RunState.is_active() else ""
		if tag != "":
			_shoot_once(tag)
	if RunState.is_active() and RunState.act_index == 1 and RunState.room_in_act == 2 and seconds > 6.0:
		_shoot_once("10_latian")
	if RunState.is_active() and RunState.act_index == 2 and RunState.room_in_act == 2 and seconds > 6.0:
		_shoot_once("10_bundok")


func _log_room(room: Node, player: Player) -> void:
	var line := "  %s room %2d  %-30s %5.1fs  Lv %2d  HP %3d/%3d  ginto %3d  relics %d  boons %d" % [
		_heroes[_hero_index], RunState.room_number, room.room.display_name if not RunState.is_peaceful_room() else room.feature.kind,
		_room_frames / FPS, player.level, player.health, player.character.max_health, RunState.ginto,
		RunState.relics.size(), player.boons.size()]
	print(line)


func _walk(direction: Vector2) -> void:
	for action in ["move_left", "move_right", "move_up", "move_down"]:
		Input.action_release(action)
	if direction.x < -0.3: Input.action_press("move_left")
	if direction.x > 0.3: Input.action_press("move_right")
	if direction.y < -0.3: Input.action_press("move_up")
	if direction.y > 0.3: Input.action_press("move_down")


func _tap(action: String) -> void:
	var press := InputEventAction.new()
	press.action = action
	press.pressed = true
	Input.parse_input_event(press)
	var release := InputEventAction.new()
	release.action = action
	release.pressed = false
	Input.parse_input_event.call_deferred(release)


func _shoot_once(shot_name: String) -> void:
	if _shots_dir == "" or _taken.has(shot_name):
		return
	_taken[shot_name] = true
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(_shots_dir + shot_name + ".png")


func _finish() -> void:
	print("==== Playtest summary ====")
	for line in _results:
		print(line)
	print("Problems: %d" % _problems.size())
	for problem in _problems:
		print("PROBLEM: " + problem)
	get_tree().root.get_node("Fx").shutdown()
	get_tree().paused = false
	if get_tree().current_scene:
		get_tree().current_scene.queue_free()
	for i in 3:
		await get_tree().process_frame
	get_tree().quit(1 if not _problems.is_empty() else 0)

# Author: Karl Bien Madrid
extends Node
## Remembers the current run between rooms: which room you are in, the reward
## waiting in it, and the player's stats, HP, level and XP.
## Always loaded (autoload), so every scene can reach it as `RunState`.

const DEFAULT_RUN: RunData = preload("res://data/runs/first_run.tres")

var run: RunData
## 1 for the first room. The boss room is `rooms_before_boss + 1`.
var room_number := 0
var current_room: RoomData
## Granted when the current room is cleared. Null in the first room.
var pending_reward: RewardData
## Diwa collected this run (it's added to SaveData as it's picked up).
var run_diwa := 0
var second_life_used := false

var _saved_player := {}


func is_active() -> bool:
	return run != null


func start_run(run_data: RunData = DEFAULT_RUN) -> void:
	run = run_data
	room_number = 1
	pending_reward = null
	run_diwa = 0
	second_life_used = false
	_saved_player = {}
	current_room = _pick_room(null)


func end_run() -> void:
	run = null
	room_number = 0
	current_room = null
	pending_reward = null
	_saved_player = {}


func total_rooms() -> int:
	return run.rooms_before_boss + 1


func is_boss_room() -> bool:
	return room_number > run.rooms_before_boss


## How much to multiply wave enemy counts by in the current room.
func difficulty_multiplier() -> float:
	if not current_room.scales_with_depth:
		return 1.0
	return 1.0 + run.difficulty_per_room * (room_number - 1)


## The rewards to show on this room's exit doors. A single null means the boss door.
func next_door_rewards() -> Array[RewardData]:
	if room_number == run.rooms_before_boss:
		return [null]
	var rewards := run.reward_pool.duplicate()
	rewards.shuffle()
	rewards.resize(mini(randi_range(run.min_doors, run.max_doors), rewards.size()))
	return rewards


## Move to the next room, which will grant `reward` when cleared.
func advance(reward: RewardData) -> void:
	room_number += 1
	pending_reward = reward
	current_room = run.boss_room if is_boss_room() else _pick_room(current_room)


func store_player(player: Player) -> void:
	_saved_player = {
		"character": player.character,
		"health": player.health,
		"level": player.level,
		"xp": player.xp,
		"boons": player.boons.duplicate(),
		"kills": player.kills,
	}


## Give a freshly spawned player the stats carried over from the last room.
func restore_player(player: Player) -> void:
	if _saved_player.is_empty():
		return
	player.character = _saved_player.character
	player.health = _saved_player.health
	player.level = _saved_player.level
	player.xp = _saved_player.xp
	player.boons = _saved_player.boons
	player.kills = _saved_player.kills


func _pick_room(avoid: RoomData) -> RoomData:
	# Only rooms allowed at this depth, and never the same room twice in a row.
	var fits_depth := run.room_pool.filter(func(room: RoomData) -> bool:
		return room.min_depth <= room_number and room_number <= room.max_depth)
	if fits_depth.is_empty():
		fits_depth = run.room_pool
	var options := fits_depth.filter(func(room: RoomData) -> bool: return room != avoid)
	if options.is_empty():
		options = fits_depth
	return options.pick_random()


## The look of the current room: its own biome, or the one for this stage of the run.
func current_biome() -> BiomeData:
	if current_room and current_room.biome:
		return current_room.biome
	var biome_name := "gubat"
	if run and room_number > run.rooms_before_boss * 2 / 3:
		biome_name = "bundok"
	elif run and room_number > run.rooms_before_boss / 3:
		biome_name = "latian"
	return load("res://data/biomes/%s.tres" % biome_name)

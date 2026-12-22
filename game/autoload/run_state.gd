# Author: Karl Bien Madrid
extends Node
## Remembers the current run between rooms: which act and room you're in, the
## reward waiting in it, ginto and anting-anting, the run's omen and Lagim level,
## and the player's stats. Always loaded (autoload), reachable as `RunState`.

signal relic_combined(legendary: RelicData)

const DEFAULT_RUN: RunData = preload("res://data/runs/first_run.tres")
## A fight-free room, used for the shop, spring and mystery rooms.
const PEACEFUL_ROOM_SIZE := Vector2(1600, 1100)
## Each Lagim level: more enemy health and damage, faster enemies.
const LAGIM_HEALTH := 0.2
const LAGIM_DAMAGE := 0.1
const LAGIM_SPEED := 0.05

var run: RunData
var act_index := 0
## 1 for an act's first room; the act's boss room is `rooms_before_boss + 1`.
var room_in_act := 0
## Counts every room of the run (1 to 15).
var room_number := 0
var current_room: RoomData
## Granted when the current room is cleared. Null in the first room.
var pending_reward: RewardData
var ginto := 0
var relics: Array[RelicData] = []
var omen: OmenData
var lagim := 0
## Diwa collected this run (it's added to SaveData as it's picked up).
var run_diwa := 0
var second_life_used := false
var egg_used := false
var kills := 0
var started_at := 0
## Extra enemy health from accepting the Bakunawa's gold.
var curse_health := 0.0

var _saved_player := {}
var _peaceful_room: RoomData


func is_active() -> bool:
	return run != null


func start_run(run_data: RunData = DEFAULT_RUN, lagim_level := 0) -> void:
	run = run_data
	act_index = 0
	room_in_act = 1
	room_number = 1
	pending_reward = null
	ginto = 0
	relics.clear()
	lagim = lagim_level
	omen = run.omen_pool.pick_random() if not run.omen_pool.is_empty() else null
	run_diwa = 0
	second_life_used = false
	egg_used = false
	kills = 0
	curse_health = 0.0
	started_at = Time.get_ticks_msec()
	_saved_player = {}
	current_room = _pick_room(null)


func end_run() -> void:
	run = null
	room_number = 0
	room_in_act = 0
	current_room = null
	pending_reward = null
	_saved_player = {}


func act() -> ActData:
	return run.acts[act_index]


func total_rooms() -> int:
	var total := 0
	for each in run.acts:
		total += each.rooms_before_boss + 1
	return total


func is_boss_room() -> bool:
	return room_in_act > act().rooms_before_boss


func is_final_boss() -> bool:
	return is_boss_room() and act_index == run.acts.size() - 1


## The current room is an elite fight (it will give an anting-anting).
func is_elite_room() -> bool:
	return pending_reward != null and pending_reward.kind == RewardData.Kind.RELIC


func is_peaceful_room() -> bool:
	return pending_reward != null and pending_reward.is_peaceful()


## How much to multiply wave enemy counts by in the current room.
func difficulty_multiplier() -> float:
	if not current_room.scales_with_depth:
		return 1.0
	return 1.0 + run.difficulty_per_room * (room_in_act - 1) + (omen.enemy_count_pct if omen else 0.0)


func enemy_health_multiplier() -> float:
	return act().enemy_health_scale * (1.0 + (omen.enemy_health_pct if omen else 0.0) + curse_health) * (1.0 + LAGIM_HEALTH * lagim)


func enemy_damage_multiplier() -> float:
	return act().enemy_damage_scale * (1.0 + LAGIM_DAMAGE * lagim)


func enemy_speed_multiplier() -> float:
	return 1.0 + (omen.enemy_speed_pct if omen else 0.0) + LAGIM_SPEED * lagim


func healing_multiplier() -> float:
	return omen.healing_scale if omen else 1.0


func xp_multiplier() -> float:
	var bonus := omen.xp_pct if omen else 0.0
	for relic in relics:
		bonus += relic.xp_pct
	return 1.0 + bonus


func ginto_multiplier() -> float:
	var bonus := omen.ginto_pct if omen else 0.0
	for relic in relics:
		bonus += relic.ginto_pct
	return 1.0 + bonus


## A shop price after the omen's discount.
func price(base: int) -> int:
	return maxi(1, roundi(base * (1.0 - (omen.shop_discount if omen else 0.0))))


func add_ginto(amount: int) -> int:
	var gained := roundi(amount * ginto_multiplier())
	ginto += gained
	return gained


## The rewards to show on this room's exit doors. A single null means the boss door.
func next_door_rewards() -> Array[RewardData]:
	if is_boss_room():
		# After an act's boss: one door on to the next act.
		return [run.reward_pool.pick_random()]
	if room_in_act == act().rooms_before_boss:
		return [null]
	var count := randi_range(run.min_doors, run.max_doors)
	var doors: Array[RewardData] = []
	var ordinary := run.reward_pool.duplicate()
	ordinary.shuffle()
	var elite_chance := run.elite_chance + (omen.elite_chance if omen else 0.0) + 0.05 * act_index
	var event_chance := run.event_chance + (omen.event_chance if omen else 0.0)
	for i in count:
		var roll := randf()
		var special: RewardData = null
		if roll < elite_chance:
			special = run.elite_reward
		elif roll < elite_chance + run.shop_chance:
			special = run.shop_reward
		elif roll < elite_chance + run.shop_chance + run.spring_chance:
			special = run.spring_reward
		elif roll < elite_chance + run.shop_chance + run.spring_chance + event_chance:
			special = run.event_reward
		if special and not special in doors:
			doors.append(special)
		elif not ordinary.is_empty():
			doors.append(ordinary.pop_back())
	# The room before the boss door always offers a chance to shop.
	if room_in_act == act().rooms_before_boss - 1 and not run.shop_reward in doors:
		doors[doors.size() - 1] = run.shop_reward
	return doors


## Move to the next room, which will grant `reward` when cleared.
func advance(reward: RewardData) -> void:
	room_number += 1
	if is_boss_room():
		act_index = mini(act_index + 1, run.acts.size() - 1)
		room_in_act = 1
	else:
		room_in_act += 1
	pending_reward = reward
	if is_boss_room():
		current_room = act().boss_room
	elif reward != null and reward.is_peaceful():
		current_room = _get_peaceful_room()
	else:
		current_room = _pick_room(current_room)


## True when this is the first room of an act (show the act's intro).
func is_act_start() -> bool:
	return room_in_act == 1


## Anting-anting to offer: ones you don't have, no legendaries (those combine).
func offer_relics(count: int) -> Array[RelicData]:
	var choices: Array[RelicData] = run.relic_pool.filter(func(relic: RelicData) -> bool:
		return relic.recipe.is_empty() and not owns_relic(relic))
	choices.shuffle()
	choices.resize(mini(count, choices.size()))
	return choices


func owns_relic(relic: RelicData) -> bool:
	if relic in relics:
		return true
	# A relic used up in a legendary counts as owned.
	for owned in relics:
		if relic in owned.recipe:
			return true
	return false


## Gain an anting-anting. Returns the legendary it formed, if any (already applied).
func add_relic(relic: RelicData, player: Player) -> RelicData:
	relics.append(relic)
	player.apply_relic(relic)
	for legendary in run.relic_pool:
		if legendary.recipe.is_empty() or legendary in relics:
			continue
		if legendary.recipe.all(func(part: Resource) -> bool: return part in relics):
			for part in legendary.recipe:
				relics.erase(part)
			relics.append(legendary)
			player.apply_relic(legendary)
			relic_combined.emit(legendary)
			return legendary
	return null


## Total `power` of every owned relic with this effect (0 if none).
func relic_power(effect: String) -> float:
	var total := 0.0
	for relic in relics:
		if relic.effect == effect:
			total += relic.power if relic.power != 0.0 else 1.0
	return total


func store_player(player: Player) -> void:
	_saved_player = {
		"character": player.character,
		"health": player.health,
		"level": player.level,
		"xp": player.xp,
		"boons": player.boons.duplicate(),
		"kills": player.kills,
		"special": player.attack.special_meter,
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
	player.dash_charges_left = player.character.dash_charges
	player.attack.special_meter = _saved_player.special


## The look of the current room: its own biome, or the act's.
func current_biome() -> BiomeData:
	if current_room and current_room.biome:
		return current_room.biome
	return act().biome if run else load("res://data/biomes/gubat.tres")


func _get_peaceful_room() -> RoomData:
	if _peaceful_room == null:
		_peaceful_room = RoomData.new()
		_peaceful_room.display_name = "Peaceful Room"
		_peaceful_room.room_size = PEACEFUL_ROOM_SIZE
		_peaceful_room.wave_set = WaveSet.new()
		_peaceful_room.scales_with_depth = false
	return _peaceful_room


func _pick_room(avoid: RoomData) -> RoomData:
	# Never the same room twice in a row, when there is a choice.
	var options := act().room_pool.filter(func(room: RoomData) -> bool: return room != avoid)
	if options.is_empty():
		options = act().room_pool
	return options.pick_random()

# Author: Karl Bien Madrid
extends Node2D
## One combat room of a run. Its size, waves and clear rule come from the
## current RoomData in RunState. When cleared, it grants the room's reward and
## opens doors to the next room. Clearing the boss room wins the run.
## When the run ends (victory or defeat), it returns to the hub.

const ROOM_SCENE := "res://scenes/rooms/arena_room.tscn"
const HUB_SCENE := "res://scenes/hub/hub.tscn"
const DOOR_SCENE := preload("res://scenes/rooms/door.tscn")
const RESTART_DELAY := 2.5
const VICTORY_DELAY := 4.0
## Second Life brings you back with this share of max HP.
const SECOND_LIFE_HEALTH := 0.3
const CLEARED_BANNER_TIME := 1.5
const DOOR_SPACING := 240.0
## How far below the top wall the doors appear.
const DOOR_INSET := 80.0

enum State { FIGHTING, CLEARED, OVER }

@export var wall_thickness := 32.0

var room: RoomData
var state := State.FIGHTING
var doors: Array[Door] = []

var _room_size: Vector2
var _hurt_glow := 0.0
## Remembered at load, because the run ends (and RunState resets) on death or victory.
var _is_boss_room := false
var _room_label := ""
var _wall_rects: Array[Rect2] = []
var _time_in_room := 0.0

@onready var _player: Player = $Player
@onready var _spawner: WaveSpawner = $WaveSpawner
@onready var _xp_bar: ProgressBar = $HUD/XpBar
@onready var _stats_label: Label = $HUD/Stats
@onready var _hp_bar: ProgressBar = $HUD/HpBar
@onready var _hp_text: Label = $HUD/HpBar/HpText
@onready var _boon_label: Label = $HUD/Boons
@onready var _diwa_label: Label = $HUD/Diwa
@onready var _boss_bar: ProgressBar = $HUD/BossBar
@onready var _boss_name: Label = $HUD/BossBar/BossName
@onready var _objective_label: Label = $HUD/Objective
@onready var _banner_label: Label = $HUD/Banner
@onready var _level_up_menu: LevelUpMenu = $LevelUpMenu
@onready var _special_bar: ProgressBar = $HUD/SpecialBar
@onready var _special_label: Label = $HUD/SpecialBar/SpecialLabel
@onready var _dash_label: Label = $HUD/DashPips
@onready var _portrait: TextureRect = $HUD/Portrait
@onready var _vignette: ColorRect = $HUD/Vignette


func _ready() -> void:
	if not RunState.is_active():
		RunState.start_run()
	room = RunState.current_room
	_room_size = room.room_size
	_is_boss_room = RunState.is_boss_room()
	_room_label = "BOSS" if _is_boss_room else "%d/%d" % [RunState.room_number, RunState.total_rooms()]
	_build_walls()
	var decor := RoomDecor.new()
	decor.biome = RunState.current_biome()
	decor.room_size = _room_size
	decor.wall_thickness = wall_thickness
	decor.seed_value = hash(room.display_name) + RunState.room_number * 7919
	add_child(decor)
	move_child(decor, 0)
	decor.build(self)
	Fx.music("boss" if _is_boss_room else "battle")
	add_child(TouchControls.new())

	RunState.restore_player(_player)
	_player.died.connect(_on_player_died)
	_player.hurt.connect(func(_amount: int) -> void: _hurt_glow = 1.0)
	_portrait.texture = _player.character.sprite
	_level_up_menu.connect_player(_player)

	_spawner.wave_set = room.wave_set
	_spawner.loop_last_wave = room.clear_mode == RoomData.ClearMode.SURVIVE
	_spawner.count_multiplier = RunState.difficulty_multiplier()
	_spawner.start(_player, Rect2(-_room_size / 2.0, _room_size))


func _process(delta: float) -> void:
	if state == State.FIGHTING:
		_time_in_room += delta
		if _is_clear_condition_met():
			_clear_room()
	_update_hud()


func _is_clear_condition_met() -> bool:
	if _player.health <= 0:
		return false
	if room.clear_mode == RoomData.ClearMode.SURVIVE:
		return _time_in_room >= room.survive_time
	return _spawner.is_finished_spawning() and get_tree().get_node_count_in_group("enemies") == 0


func _clear_room() -> void:
	state = State.CLEARED
	_spawner.stop()
	# In SURVIVE rooms, leftover enemies vanish. Orbs fly to the player.
	for node in get_tree().get_nodes_in_group("enemies") + get_tree().get_nodes_in_group("enemy_projectiles"):
		node.queue_free()
	for orb: XpOrb in get_tree().get_nodes_in_group("xp_orbs"):
		orb.attract()
	_player.heal(int(SaveData.bonus("room_clear_heal")))
	_grant_reward(RunState.pending_reward)
	SaveData.save_game()
	if _is_boss_room:
		_win_run()
		return
	_show_banner("Room cleared!", CLEARED_BANNER_TIME)
	Fx.play("select")
	_open_doors()


func _grant_reward(reward: RewardData) -> void:
	if reward == null:
		return
	match reward.kind:
		RewardData.Kind.UPGRADE:
			_level_up_menu.offer_upgrade()
		RewardData.Kind.HEAL:
			_player.heal(int(reward.amount))
			Fx.play("heal")
		RewardData.Kind.BONUS_XP:
			_player.add_xp(int(reward.amount))
		RewardData.Kind.BOON:
			_level_up_menu.offer_boon(reward.deity)


func _open_doors() -> void:
	var rewards := RunState.next_door_rewards()
	var first_x := -DOOR_SPACING * (rewards.size() - 1) / 2.0
	for i in rewards.size():
		var door: Door = DOOR_SCENE.instantiate()
		door.reward = rewards[i]
		door.position = Vector2(first_x + i * DOOR_SPACING, -_room_size.y / 2.0 + DOOR_INSET)
		door.entered.connect(_on_door_entered)
		add_child(door)
		doors.append(door)


func _on_door_entered(reward: RewardData) -> void:
	if state != State.CLEARED:
		return
	state = State.OVER
	Fx.play("door")
	RunState.store_player(_player)
	RunState.advance(reward)
	get_tree().change_scene_to_file.call_deferred(ROOM_SCENE)


func _win_run() -> void:
	state = State.OVER
	SaveData.wins += 1
	Fx.play("victory")
	_end_run("Victory!\nRun complete", VICTORY_DELAY)


func _on_player_died() -> void:
	if SaveData.level_of("second_life") > 0 and not RunState.second_life_used:
		RunState.second_life_used = true
		_player.revive(SECOND_LIFE_HEALTH)
		_show_banner("Bathala grants you a second life!", CLEARED_BANNER_TIME)
		return
	state = State.OVER
	_player.set_physics_process(false)
	_spawner.stop()
	Fx.play("defeat")
	_end_run("Defeated!", RESTART_DELAY)


## Record the run, show the result, then return to the hub.
func _end_run(title: String, delay: float) -> void:
	SaveData.runs += 1
	SaveData.save_game()
	_show_banner("%s\n+%d Diwa" % [title, RunState.run_diwa])
	RunState.end_run()
	await get_tree().create_timer(delay).timeout
	get_tree().change_scene_to_file(HUB_SCENE)


func _show_banner(text: String, hide_after := 0.0) -> void:
	_banner_label.text = text
	_banner_label.show()
	if hide_after > 0.0:
		await get_tree().create_timer(hide_after).timeout
		if _banner_label.text == text:
			_banner_label.hide()


func _update_hud() -> void:
	_xp_bar.max_value = _player.xp_to_next_level()
	_xp_bar.value = _player.xp
	var meter := _player.attack.special_meter
	_special_bar.value = meter
	_special_label.text = "%s  READY! (Q)" % _player.character.special_name if meter >= 1.0 else _player.character.special_name
	_special_bar.modulate = Color(1.3, 1.2, 0.8) if meter >= 1.0 else Color.WHITE
	_dash_label.text = "Dash " + "●".repeat(_player.dash_charges_left) + "○".repeat(maxi(0, _player.character.dash_charges - _player.dash_charges_left))
	_hurt_glow = move_toward(_hurt_glow, 0.0, get_process_delta_time() * 3.0)
	var material := _vignette.material as ShaderMaterial
	material.set_shader_parameter("hurt", _hurt_glow)
	material.set_shader_parameter("low_health", 1.0 if _player.health > 0 and _player.health < _player.character.max_health * 0.3 else 0.0)
	_hp_bar.max_value = _player.character.max_health
	_hp_bar.value = _player.health
	_hp_text.text = "HP %d / %d" % [_player.health, _player.character.max_health]
	_stats_label.text = "Lv %d    Room %s" % [_player.level, _room_label]
	_diwa_label.text = "Diwa %d" % SaveData.diwa
	_update_boss_bar()
	_boon_label.text = "\n".join(_player.boons.map(func(boon: BoonData) -> String: return boon.display_name))
	_objective_label.text = _objective_text()


func _update_boss_bar() -> void:
	var boss: Enemy = null
	for enemy: Enemy in get_tree().get_nodes_in_group("enemies"):
		if enemy.data.show_health_bar:
			boss = enemy
			break
	_boss_bar.visible = boss != null
	if boss:
		_boss_bar.max_value = boss.data.max_health
		_boss_bar.value = maxf(boss.health, 0.0)
		_boss_name.text = boss.data.display_name


func _objective_text() -> String:
	match state:
		State.CLEARED:
			return "Choose a door"
		State.OVER:
			return ""
	if room.clear_mode == RoomData.ClearMode.SURVIVE:
		var left := ceili(maxf(room.survive_time - _time_in_room, 0.0))
		return "Survive  %d:%02d" % [left / 60, left % 60]
	var text := "Defeat the boss and its minions" if _is_boss_room else "Defeat all enemies"
	if _spawner.is_finished_spawning():
		text += "  -  %d left" % get_tree().get_node_count_in_group("enemies")
	return text


func _build_walls() -> void:
	_wall_rects = RoomWalls.build(self, _room_size, wall_thickness)
	RoomWalls.limit_camera(_player.get_node("Camera2D"), _room_size, wall_thickness)

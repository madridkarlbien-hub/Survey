# Author: Karl Bien Madrid
extends Node2D
## One room of a run. What happens here comes from RunState:
##   - fights (ordinary or elite), with waves and a clear rule from RoomData;
##   - peaceful rooms: Aling Nena's sari-sari store, a spring, or a mystery;
##   - act bosses, and Bakunawa at the very end.
## When cleared it grants the room's reward and opens doors to the next room.
## When the run ends (victory or defeat) it shows a summary, then the hub.

const ROOM_SCENE := "res://scenes/rooms/arena_room.tscn"
const HUB_SCENE := "res://scenes/hub/hub.tscn"
const DOOR_SCENE := preload("res://scenes/rooms/door.tscn")
const BANNER_TIME := 1.8
const INTRO_TIME := 3.2
const SUMMARY_DELAY := 1.6
## Revives: Sarimanok's egg (relic) and Second Life (shrine upgrade).
const EGG_HEALTH := 0.5
const SECOND_LIFE_HEALTH := 0.3
## Healing after beating an act's boss.
const ACT_CLEAR_HEAL := 0.3
const DOOR_SPACING := 240.0
## How far below the top wall the doors appear.
const DOOR_INSET := 80.0
const FEATURE_REACH := 130.0
## Shop prices before discounts.
const PRICE_COMMON := 90
const PRICE_RARE := 140
const PRICE_HEAL := 45
const PRICE_BOON := 130
const SPRING_HEAL := 0.4
const SPRING_MAX_HEALTH := 12

enum State { FIGHTING, CLEARED, OVER }

@export var wall_thickness := 32.0

var room: RoomData
var state := State.FIGHTING
var doors: Array[Door] = []
## The shop/spring/shrine in a peaceful room (null in fights).
var feature: RoomFeature
@onready var choice_menu := ChoiceMenu.new()

var _room_size: Vector2
var _hurt_glow := 0.0
## Remembered at load, because the run ends (and RunState resets) on death or victory.
var _is_boss_room := false
var _is_final_boss := false
var _room_label := ""
var _wall_rects: Array[Rect2] = []
var _time_in_room := 0.0
var _shop_stock: Array[Dictionary] = []
var _spring_used := false
var _event_used := false
var _hints_shown := {}
var _hint_left := 0.0
@onready var _touch := TouchControls.new()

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
@onready var _ginto_label: Label = $HUD/Ginto
@onready var _relic_label: Label = $HUD/Relics
@onready var _prompt: Label = $HUD/Prompt
@onready var _hud_art := HudArt.new()


func _ready() -> void:
	if not RunState.is_active():
		RunState.start_run()
	room = RunState.current_room
	_room_size = room.room_size
	_is_boss_room = RunState.is_boss_room()
	_is_final_boss = RunState.is_final_boss()
	_room_label = "BOSS" if _is_boss_room else "%d/%d" % [RunState.room_number, RunState.total_rooms()]
	_install_hud_art()
	_build_walls()
	var decor := RoomDecor.new()
	decor.biome = RunState.current_biome()
	decor.room_size = _room_size
	decor.wall_thickness = wall_thickness
	decor.seed_value = hash(room.display_name) + RunState.room_number * 7919
	add_child(decor)
	move_child(decor, 0)
	decor.build(self)
	add_child(_touch)
	add_child(choice_menu)
	var pause := PauseMenu.new()
	pause.blocking_menus = [choice_menu, _level_up_menu]
	pause.on_leave = func() -> void:
		if state != State.OVER:
			_player.health = 0
			_on_player_died()
	add_child(pause)

	RunState.restore_player(_player)
	_player.begin_room()
	_player.died.connect(_on_player_died)
	_player.hurt.connect(func(_amount: int) -> void: _hurt_glow = 1.0)
	_portrait.texture = _player.character.sprite
	_level_up_menu.connect_player(_player)
	if not RunState.relic_combined.is_connected(_on_relic_combined):
		RunState.relic_combined.connect(_on_relic_combined)

	if RunState.is_peaceful_room():
		Fx.music("hub")
		_start_peaceful_room()
	else:
		Fx.music("boss" if _is_boss_room else "battle")
		_spawner.wave_set = room.wave_set
		_spawner.loop_last_wave = room.clear_mode == RoomData.ClearMode.SURVIVE
		_spawner.count_multiplier = RunState.difficulty_multiplier()
		_spawner.start(_player, Rect2(-_room_size / 2.0, _room_size))
	_show_intro()


func _exit_tree() -> void:
	if RunState.relic_combined.is_connected(_on_relic_combined):
		RunState.relic_combined.disconnect(_on_relic_combined)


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
	# In SURVIVE rooms, leftover enemies vanish. Pickups fly to the player.
	for node in get_tree().get_nodes_in_group("enemies") + get_tree().get_nodes_in_group("enemy_projectiles"):
		node.queue_free()
	for orb: XpOrb in get_tree().get_nodes_in_group("xp_orbs"):
		orb.attract()
	_player.heal(int(SaveData.bonus("room_clear_heal")))
	SaveData.save_game()
	if _is_final_boss:
		_win_run()
		return
	if _is_boss_room:
		show_banner("%s cleared!" % RunState.act().display_name, BANNER_TIME)
		Fx.play("victory")
		_player.heal(int(_player.character.max_health * ACT_CLEAR_HEAL))
		offer_random_boon()
	else:
		show_banner("Room cleared!", BANNER_TIME)
		Fx.play("select")
		_grant_reward(RunState.pending_reward)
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
		RewardData.Kind.GINTO:
			var gained := RunState.add_ginto(int(reward.amount))
			Fx.play("coin")
			Fx.number(_player.global_position + Vector2(0, -30), gained, Color(1, 0.8, 0.25), true)
		RewardData.Kind.RELIC:
			offer_relic_choice("The champion falls. Choose an anting-anting.")


## Offer three anting-anting to choose from.
func offer_relic_choice(subtitle: String, rare_only := false) -> void:
	var offers := RunState.offer_relics(6 if rare_only else 3)
	if rare_only:
		offers = offers.filter(func(relic: RelicData) -> bool: return relic.rarity >= RelicData.Rarity.RARE)
		if offers.is_empty():
			offers = RunState.offer_relics(1)
		offers.resize(mini(offers.size(), 3))
	if offers.is_empty():
		var gained := RunState.add_ginto(60)
		show_banner("+%d ginto" % gained, BANNER_TIME)
		return
	var options: Array[Dictionary] = []
	for relic in offers:
		options.append({"text": "%s  (%s)" % [relic.display_name, relic.rarity_name()], "detail": relic.description,
				"color": relic.color, "icon": relic.icon, "pick": take_relic.bind(relic)})
	_open_menu("Anting-anting", subtitle, options, "")


func take_relic(relic: RelicData) -> void:
	Fx.play("relic")
	RunState.add_relic(relic, _player)


## A boon pick from a random deity (boss rewards, the Tikbalang's riddle).
func offer_random_boon() -> void:
	var boon_rewards := RunState.run.reward_pool.filter(func(reward: RewardData) -> bool:
		return reward.kind == RewardData.Kind.BOON)
	if not boon_rewards.is_empty():
		_level_up_menu.offer_boon(boon_rewards.pick_random().deity)


func _on_relic_combined(legendary: RelicData) -> void:
	show_banner("Pinagsama!  %s" % legendary.display_name, 2.5)
	Fx.play("victory")
	Fx.shake(8.0)
	Fx.burst(_player.global_position, legendary.color, 40, 300.0, 6.0)


func _open_doors() -> void:
	var rewards := RunState.next_door_rewards()
	var first_x := -DOOR_SPACING * (rewards.size() - 1) / 2.0
	for i in rewards.size():
		var door: Door = DOOR_SCENE.instantiate()
		door.reward = rewards[i]
		door.leads_to_next_act = _is_boss_room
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
	Fx.change_scene(ROOM_SCENE)


# ----------------------------------------------------------- peaceful rooms
func _start_peaceful_room() -> void:
	state = State.CLEARED
	feature = RoomFeature.new()
	match RunState.pending_reward.kind:
		RewardData.Kind.SHOP:
			feature.kind = "shop"
			_stock_shop()
		RewardData.Kind.SPRING:
			feature.kind = "spring"
		_:
			feature.kind = "event"
	feature.position = Vector2(0, -60)
	add_child(feature)
	_open_doors()
	# Open the menu right away; walk back to the feature to see it again.
	get_tree().create_timer(0.6).timeout.connect(use_feature)


## Open the peaceful room's menu (also called by Interact near the feature).
func use_feature() -> void:
	if feature == null or choice_menu.visible or _level_up_menu.visible or state == State.OVER:
		return
	match feature.kind:
		"shop":
			_open_menu("Aling Nena's Sari-sari Store", _shop_greeting(), _shop_options())
		"spring":
			if _spring_used:
				show_banner("The spring is still.", 1.2)
				return
			_open_menu("Bukal", "Clear water bubbles up from the stones. Choose one blessing.", [
				{"text": "Drink  (heal 40%)", "detail": "Restore 40% of your health.", "icon": "drop", "color": Color(0.5, 0.8, 1.0), "pick": func() -> void:
					_spring_used = true
					_player.heal(int(_player.character.max_health * SPRING_HEAL))
					Fx.play("heal")},
				{"text": "Bathe  (+%d max HP)" % SPRING_MAX_HEALTH, "detail": "Grow sturdier for the rest of the run.", "icon": "heart", "color": Color(1, 0.5, 0.55), "pick": func() -> void:
					_spring_used = true
					_player.character.max_health += SPRING_MAX_HEALTH
					_player.heal(SPRING_MAX_HEALTH)
					Fx.play("heal")},
			])
		"event":
			if _event_used:
				show_banner("Only silence remains.", 1.2)
				return
			_event_used = true
			var event := RunEvents.random_event(self, _player)
			var options: Array[Dictionary] = []
			options.assign(event.options)
			_open_menu(event.title, event.text, options, "")


func _stock_shop() -> void:
	_shop_stock.clear()
	for relic in RunState.offer_relics(3):
		var cost := RunState.price(PRICE_RARE if relic.rarity >= RelicData.Rarity.RARE else PRICE_COMMON)
		_shop_stock.append({"kind": "relic", "relic": relic, "cost": cost, "sold": false})
	_shop_stock.append({"kind": "heal", "cost": RunState.price(PRICE_HEAL), "sold": false})
	_shop_stock.append({"kind": "boon", "cost": RunState.price(PRICE_BOON), "sold": false})


func _shop_greeting() -> String:
	return "\"Ay, iho! Come, come. Everything's on sale tonight.\"   You have %d ginto." % RunState.ginto


func _shop_options() -> Array[Dictionary]:
	var options: Array[Dictionary] = []
	for i in _shop_stock.size():
		var item: Dictionary = _shop_stock[i]
		var text := ""
		var detail := ""
		var color := Color.WHITE
		var icon := "bag"
		match item.kind:
			"relic":
				text = item.relic.display_name
				detail = item.relic.description
				color = item.relic.color
				icon = item.relic.icon
			"heal":
				icon = "heart"
				color = Color(1, 0.5, 0.5)
				text = "Karinderya meal  (heal 40%)"
				detail = "A hot bowl of arroz caldo. Restore 40% of your health."
			"boon":
				icon = "star"
				color = Color(1, 0.85, 0.45)
				text = "Bundle of offerings  (a deity's blessing)"
				detail = "Offerings that call a random deity to bless you."
		var sold: bool = item.sold
		options.append({"text": "%s   -   %s" % [text, "SOLD" if sold else "%d ginto" % item.cost], "detail": detail,
				"color": color, "icon": icon, "enabled": not sold and RunState.ginto >= item.cost, "keep_open": true,
				"pick": buy.bind(i)})
	return options


## Buy the shop item at `index`. Returns false if sold out or too expensive.
func buy(index: int) -> bool:
	var item: Dictionary = _shop_stock[index]
	if item.sold or RunState.ginto < item.cost:
		return false
	RunState.ginto -= item.cost
	item.sold = true
	Fx.play("coin")
	match item.kind:
		"relic":
			take_relic(item.relic)
		"heal":
			_player.heal(int(_player.character.max_health * 0.4))
			Fx.play("heal")
		"boon":
			choice_menu.close()
			offer_random_boon()
			return true
	choice_menu.set_options(_shop_options())
	choice_menu._subtitle.text = _shop_greeting()
	return true


func _open_menu(title: String, subtitle: String, options: Array[Dictionary], leave := "Leave (Esc)") -> void:
	if _level_up_menu.visible:
		# Let the upgrade pick finish first.
		await _level_up_menu.visibility_changed
	choice_menu.open(title, subtitle, options, leave)


# ------------------------------------------------------------ run endings
func _win_run() -> void:
	state = State.OVER
	SaveData.record_win(RunState.lagim)
	Fx.play("victory")
	show_banner("Tagumpay!\nThe moon is saved", 0.0)
	_end_run(true)


func _on_player_died() -> void:
	if RunState.relic_power("revive") > 0.0 and not RunState.egg_used:
		RunState.egg_used = true
		_player.revive(EGG_HEALTH)
		show_banner("The Sarimanok's egg cracks - you rise again!", BANNER_TIME)
		Fx.play("relic")
		return
	if SaveData.level_of("second_life") > 0 and not RunState.second_life_used:
		RunState.second_life_used = true
		_player.revive(SECOND_LIFE_HEALTH)
		show_banner("Bathala grants you a second life!", BANNER_TIME)
		return
	state = State.OVER
	_player.set_physics_process(false)
	_spawner.stop()
	Fx.play("defeat")
	show_banner("Natalo...", 0.0)
	_end_run(false)


## Record the run, then show the summary with a button back to the hub.
func _end_run(won: bool) -> void:
	SaveData.runs += 1
	SaveData.last_run_won = won
	SaveData.save_game()
	var seconds := (Time.get_ticks_msec() - RunState.started_at) / 1000
	var summary := "%s  -  %s\nReached room %d of %d   |   %d:%02d   |   Level %d   |   %d defeated\n+%d Diwa   |   %d boons   |   %d anting-anting" % [
		_player.character.display_name, "Victory at Lagim %d!" % RunState.lagim if won else "Defeated in %s" % RunState.act().display_name,
		RunState.room_number, RunState.total_rooms(), seconds / 60, seconds % 60, _player.level, RunState.kills,
		RunState.run_diwa, _player.boons.size(), RunState.relics.size()]
	var unlocked := ""
	if won and SaveData.lagim_unlocked > RunState.lagim:
		unlocked = "  Lagim %d unlocked!" % SaveData.lagim_unlocked
	RunState.end_run()
	await get_tree().create_timer(SUMMARY_DELAY).timeout
	if not is_inside_tree():
		return
	_level_up_menu.hide()
	choice_menu.open("Tagumpay!" if won else "Natalo", summary + unlocked, [
		{"text": "Return to Kaluwalhatian", "detail": "Spend your Diwa, then try again.", "pick": return_to_hub},
	], "")


func return_to_hub() -> void:
	get_tree().paused = false
	Fx.change_scene(HUB_SCENE)


# ---------------------------------------------------------------------- HUD
func _show_intro() -> void:
	if _is_boss_room:
		show_banner(room.display_name, INTRO_TIME)
	elif RunState.is_act_start() and not RunState.is_peaceful_room():
		var text := "%s\n%s" % [RunState.act().display_name, RunState.act().intro]
		if RunState.room_number == 1 and RunState.omen:
			text += "\n\nOmen: %s - %s" % [RunState.omen.display_name, RunState.omen.description]
		show_banner(text, INTRO_TIME + (1.5 if RunState.room_number == 1 else 0.0))
	elif RunState.is_elite_room():
		show_banner("Elite room! Golden champions guard an anting-anting.", BANNER_TIME)


func show_banner(text: String, hide_after := 0.0) -> void:
	var was_shown := _banner_label.visible
	_banner_label.text = text
	_banner_label.show()
	if not was_shown:
		_banner_label.modulate.a = 0.0
		var tween := _banner_label.create_tween()
		tween.tween_property(_banner_label, "modulate:a", 1.0, 0.25)
	if hide_after > 0.0:
		await get_tree().create_timer(hide_after).timeout
		if is_inside_tree() and _banner_label.text == text:
			_banner_label.hide()


## Short tips during the first run, each shown once.
func _update_hints() -> void:
	if SaveData.runs > 0 or not RunState.is_active():
		return
	var touch := _touch.visible
	if RunState.room_number == 1 and _time_in_room > 0.5:
		_hint("move", "Move with %s. You attack on your own!" % ("the left side of the screen" if touch else "WASD or the arrow keys"))
	if RunState.room_number == 1 and _time_in_room > 7.0:
		_hint("dash", "Press %s to dash through danger - you can't be hurt while dashing." % ("DASH" if touch else "Space"))
	if _player.attack.special_meter >= 1.0:
		_hint("special", "Your special is ready! Press %s." % ("SPECIAL" if touch else "Q"))
	if state == State.CLEARED and not doors.is_empty():
		_hint("doors", "Walk into a door. Its sign shows the reward waiting in the next room.")


func _hint(key: String, text: String) -> void:
	if _hints_shown.has(key) or SaveData.hints_seen.has(key):
		return
	_hints_shown[key] = true
	SaveData.hints_seen.append(key)
	_prompt.text = text
	_prompt.show()
	_hint_left = 4.5


## Swap the plain bars for the drawn HUD (the old nodes stay, hidden, for tests).
func _install_hud_art() -> void:
	$HUD.add_child(_hud_art)
	$HUD.move_child(_hud_art, 1)
	for node in [_xp_bar, _stats_label, _hp_bar, _special_bar, _dash_label, _portrait, _diwa_label, _ginto_label, _boon_label, _relic_label]:
		node.visible = false
	# The drawn HUD paints the boss bar; the old one stays (invisible) for tests.
	_boss_bar.modulate.a = 0.0
	_banner_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	# Banner: a dark band with gold rules across the middle of the screen.
	var band := StyleBoxFlat.new()
	band.bg_color = Color(0.04, 0.02, 0.06, 0.78)
	band.border_color = Color(1, 0.82, 0.45, 0.8)
	band.border_width_top = 2
	band.border_width_bottom = 2
	band.content_margin_top = 22
	band.content_margin_left = 80
	band.content_margin_right = 80
	band.content_margin_bottom = 22
	band.shadow_color = Color(0, 0, 0, 0.4)
	band.shadow_size = 20
	_banner_label.add_theme_stylebox_override("normal", band)
	_banner_label.add_theme_font_override("font", preload("res://fonts/AlegreyaSC-Bold.ttf"))
	_banner_label.add_theme_font_size_override("font_size", 44)
	_banner_label.anchor_top = 0.5
	_banner_label.anchor_bottom = 0.5
	_banner_label.offset_top = -40
	_banner_label.offset_bottom = 40
	_banner_label.grow_vertical = Control.GROW_DIRECTION_BOTH
	var plate := StyleBoxFlat.new()
	plate.bg_color = Color(0.04, 0.02, 0.06, 0.72)
	plate.border_color = Color(1, 0.82, 0.45, 0.5)
	plate.set_border_width_all(1)
	plate.set_corner_radius_all(6)
	plate.content_margin_left = 16
	plate.content_margin_right = 16
	plate.content_margin_top = 4
	plate.content_margin_bottom = 4
	for label: Label in [_objective_label, _prompt]:
		label.add_theme_stylebox_override("normal", plate)
		label.add_theme_font_override("font", preload("res://fonts/AlegreyaSC-Bold.ttf"))
		label.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
		label.add_theme_font_size_override("font_size", 20)
	_objective_label.anchor_left = 0.5
	_objective_label.anchor_right = 0.5
	_objective_label.offset_left = -220
	_objective_label.offset_right = 220
	_prompt.anchor_left = 0.5
	_prompt.anchor_right = 0.5
	_prompt.offset_left = -360
	_prompt.offset_right = 360


func _update_hud() -> void:
	var meter := _player.attack.special_meter
	_special_bar.value = meter
	_special_label.text = "%s  READY! (Q)" % _player.character.special_name if meter >= 1.0 else _player.character.special_name
	_special_bar.modulate = Color(1.3, 1.2, 0.8) if meter >= 1.0 else Color.WHITE
	_dash_label.text = "Dash %d/%d" % [_player.dash_charges_left, _player.character.dash_charges]
	_hurt_glow = move_toward(_hurt_glow, 0.0, get_process_delta_time() * 3.0)
	var material := _vignette.material as ShaderMaterial
	material.set_shader_parameter("hurt", _hurt_glow)
	material.set_shader_parameter("low_health", 1.0 if _player.health > 0 and _player.health < _player.character.max_health * 0.3 else 0.0)
	_hp_bar.max_value = _player.character.max_health
	_hp_bar.value = _player.health
	_hp_text.text = "HP %d / %d" % [_player.health, _player.character.max_health]
	_xp_bar.max_value = _player.xp_to_next_level()
	_xp_bar.value = _player.xp
	_stats_label.text = "Lv %d    Room %s" % [_player.level, _room_label]
	_hud_art.player = _player
	_hud_art.room_label = _room_label
	_diwa_label.text = "Diwa %d" % SaveData.diwa
	_ginto_label.text = "Ginto %d" % RunState.ginto if RunState.is_active() else ""
	_boon_label.text = "\n".join(_player.boons.map(func(boon: BoonData) -> String: return boon.display_name))
	_relic_label.text = "\n".join(RunState.relics.map(func(relic: RelicData) -> String: return relic.display_name)) if RunState.is_active() else ""
	var near_feature := feature != null and _player.global_position.distance_to(feature.global_position) <= FEATURE_REACH \
			and not choice_menu.visible and state != State.OVER
	_update_hints()
	_hint_left = maxf(_hint_left - get_process_delta_time(), 0.0)
	if _hint_left <= 0.0:
		_prompt.visible = near_feature
		_prompt.text = "Press %s to look" % ("E" if not _touch.visible else "the E button")
	_touch.show_interact = near_feature
	_update_boss_bar()
	_objective_label.text = _objective_text()


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("interact") and _prompt.visible and _hint_left <= 0.0:
		get_viewport().set_input_as_handled()
		use_feature()


func _update_boss_bar() -> void:
	var boss: Enemy = null
	for enemy: Enemy in get_tree().get_nodes_in_group("enemies"):
		if enemy.data.show_health_bar:
			boss = enemy
			break
	_boss_bar.visible = boss != null
	_hud_art.boss = boss
	if boss:
		_boss_bar.max_value = boss.max_health()
		_boss_bar.value = maxf(boss.health, 0.0)
		_boss_name.text = boss.data.display_name


func _objective_text() -> String:
	match state:
		State.CLEARED:
			return "Choose a door" if feature == null else "Visit the %s, then choose a door" % feature._label.text
		State.OVER:
			return ""
	if room.clear_mode == RoomData.ClearMode.SURVIVE:
		var left := ceili(maxf(room.survive_time - _time_in_room, 0.0))
		return "Survive  %d:%02d" % [left / 60, left % 60]
	var text := "Defeat the boss" if _is_boss_room else "Defeat all enemies"
	if _spawner.is_finished_spawning():
		text += "  -  %d left" % get_tree().get_node_count_in_group("enemies")
	return text


func _build_walls() -> void:
	_wall_rects = RoomWalls.build(self, _room_size, wall_thickness)
	RoomWalls.limit_camera(_player.get_node("Camera2D"), _room_size, wall_thickness)

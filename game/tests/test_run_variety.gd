# Author: Karl Bien Madrid
extends TestCase
## Anting-anting, legendary combines, ginto, the shop, springs, events,
## elite rooms and champions.


func test_relic_gives_its_stats() -> void:
	var room := await start_quiet_room()
	var player: Player = room.get_node("Player")
	var health := player.character.max_health
	RunState.add_relic(load("res://data/relics/pusong_bato.tres"), player)
	check_eq(player.character.max_health, health + 30, "Pusong Bato: +30 max HP")
	check(RunState.owns_relic(load("res://data/relics/pusong_bato.tres")), "relic is owned")


func test_two_relics_combine_into_a_legendary() -> void:
	var room := await start_quiet_room()
	var player: Player = room.get_node("Player")
	RunState.add_relic(load("res://data/relics/pusong_bato.tres"), player)
	var formed := RunState.add_relic(load("res://data/relics/bao_ng_pagong.tres"), player)
	check(formed != null and formed.display_name == "Katawang Bakal", "should form Katawang Bakal")
	check_eq(RunState.relics.size(), 1, "the two parts are replaced by the legendary")
	check(player.character.armor > 0.4, "armor from all three (%.2f)" % player.character.armor)
	check(RunState.owns_relic(load("res://data/relics/pusong_bato.tres")), "a used part still counts as owned")


func test_offered_relics_are_new_and_not_legendary() -> void:
	var room := await start_quiet_room()
	RunState.add_relic(load("res://data/relics/kampanilya.tres"), room.get_node("Player"))
	for i in 20:
		for relic in RunState.offer_relics(3):
			check(relic.recipe.is_empty(), "%s is a legendary" % relic.display_name)
			check(relic.display_name != "Kampanilya", "owned relic offered again")


func test_shield_blocks_first_hit_each_room() -> void:
	var room := await start_quiet_room()
	var player: Player = room.get_node("Player")
	RunState.add_relic(load("res://data/relics/salamin_ni_mayari.tres"), player)
	player.take_damage(30)
	check_eq(player.health, player.character.max_health, "first hit blocked")
	player._invulnerable_left = 0.0
	player.take_damage(30)
	check_eq(player.health, player.character.max_health - 30, "second hit lands")


func test_ginto_pickup_and_bonus() -> void:
	var room := await start_quiet_room()
	var player: Player = room.get_node("Player")
	RunState.add_relic(load("res://data/relics/lumang_barya.tres"), player)
	var coin: GintoCoin = load("res://scenes/pickups/ginto_coin.tscn").instantiate()
	coin.value = 10
	coin.position = player.position + Vector2(30, 0)
	room.add_child(coin)
	await wait_seconds(0.4)
	check_eq(RunState.ginto, 16, "10 ginto +60% from Lumang Barya")


func test_shop_sells_relics_for_ginto() -> void:
	var room := await _start_peaceful(load("res://data/rewards/shop.tres"))
	check(room.feature != null and room.feature.kind == "shop", "a sari-sari store")
	await wait_seconds(0.8)
	check(room.choice_menu.visible, "the store opens by itself")
	check(not room.buy(0), "can't buy with no ginto")
	RunState.ginto = 1000
	check(room.buy(0), "buy the first relic")
	check_eq(RunState.relics.size(), 1, "relic owned after buying")
	check(not room.buy(0), "sold out")
	check_eq(room.doors.size() >= 2, true, "doors are open in a peaceful room")


func test_spring_heals_once() -> void:
	var room := await _start_peaceful(load("res://data/rewards/spring.tres"))
	var player: Player = room.get_node("Player")
	player.take_damage(60)
	await wait_seconds(0.8)
	var menu: ChoiceMenu = room.choice_menu
	check(menu.visible, "spring menu opens")
	menu.pick(0)
	check(player.health > player.character.max_health - 60, "healed by the spring")
	room.use_feature()
	check(not menu.visible, "the spring works only once")


func test_events_have_choices() -> void:
	var room := await start_quiet_room()
	var player: Player = room.get_node("Player")
	for i in 30:
		var event := RunEvents.random_event(room, player)
		check(event.title != "" and event.options.size() >= 1, "event %s needs options" % event.title)


func test_elite_room_has_champions_and_gives_a_relic() -> void:
	var tiny := RoomData.new()
	tiny.clear_mode = RoomData.ClearMode.DEFEAT_ALL
	var wave := WaveData.new()
	wave.enemy = load(PLACEHOLDER_ENEMY)
	wave.enemy_count = 3
	wave.duration = 0.5
	tiny.wave_set = WaveSet.new()
	tiny.wave_set.waves = [wave]
	SaveData.reset()
	RunState.start_run()
	RunState.omen = null
	RunState.current_room = tiny
	RunState.pending_reward = load("res://data/rewards/elite.tres")
	_room = load(ROOM_SCENE).instantiate()
	tree.root.add_child(_room)
	tree.current_scene = _room
	_room.get_node("Player").health = 100000
	await wait_seconds(1.2)
	var champions := tree.get_nodes_in_group("enemies").filter(func(e: Enemy) -> bool: return e.is_champion)
	check(champions.size() >= 1, "at least one champion")
	if not champions.is_empty():
		check(champions[0].health > 20.0, "champions are tougher (%.0f)" % champions[0].health)
	kill_all_enemies()
	await wait_frames(5)
	check(_room.choice_menu.visible, "relic choice after an elite room")
	check_eq(_room.choice_menu.options.size(), 3, "three anting-anting to choose from")


## Start the run in a fight-free room with this reward (shop, spring or event).
func _start_peaceful(reward: RewardData) -> Node:
	SaveData.reset()
	RunState.start_run()
	RunState.omen = null
	RunState.advance(reward)
	_room = load(ROOM_SCENE).instantiate()
	tree.root.add_child(_room)
	tree.current_scene = _room
	await wait_frames(2)
	return _room

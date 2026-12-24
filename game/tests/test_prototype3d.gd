# Author: Karl Bien Madrid
extends TestCase
## The 3D run: rooms build, every hero's attack kills, level-ups offer cards,
## clearing a room opens doors that lead on, bosses appear, boons work, death
## ends the run with Diwa, and the run data is consistent.

const SCENE := "res://prototype3d/proto_room.tscn"


func _start_3d(kind := "fight", hero := "tikbalang", reward := "ginto") -> Node:
	Run3D.start(hero, "")
	Run3D.room_kind = kind
	Run3D.reward = reward
	Run3D.twist = ""
	var room: Node = load(SCENE).instantiate()
	tree.root.add_child(room)
	_room = room
	await wait_frames(2)
	return room


## Wait while picking the first card of any menu that opens.
func _play(room: Node, seconds: float) -> void:
	var left := seconds
	while left > 0.0:
		await wait_frames(1)
		left -= 1.0 / 60.0
		if room.menu.is_open() and not room.menu._cards.is_empty():
			room.menu._pick(room.menu._cards[0][1])


func _godlike(room: Node) -> void:
	room.hero.max_health = 1_000_000
	room.hero.health = 1_000_000


func test_every_hero_fights_and_levels() -> void:
	for id in Data3D.HEROES:
		var room := await _start_3d("fight", id)
		_godlike(room)
		await _play(room, 9.0)
		check(Run3D.kills > 0, "%s killed something (kills=%d)" % [id, Run3D.kills])
		check(Run3D.level > 1 or Run3D.xp > 0 or not room._wisps.is_empty(), "%s made foes drop XP (kills=%d level=%d xp=%d wisps=%d)" % [id, Run3D.kills, Run3D.level, Run3D.xp, room._wisps.size()])
		for enemy: Corrupted3D in room.enemies:
			check(Vector2(enemy.global_position.x, enemy.global_position.z).length() <= room.world.ARENA_RADIUS + 0.01, "foes stay inside the arena")
		room.queue_free()
		await wait_frames(2)


func test_level_up_offers_cards() -> void:
	var room := await _start_3d()
	room.gain_xp(Run3D.xp_needed())
	check(room.menu.is_open(), "a level-up opens the card menu")
	check(room.menu._cards.size() == 3, "three choices")
	check(tree.paused, "the game pauses while choosing")
	var pick: String = room.menu._cards[0][1]
	room.menu._pick(pick)
	check(not tree.paused, "the game resumes")
	check(Run3D.lvl(pick) == 1, "the picked card was taken (%s)" % pick)


func test_clearing_a_room_opens_doors_that_lead_on() -> void:
	var room := await _start_3d("fight")
	room.to_spawn = 0
	await _play(room, 5.0)
	check_eq(room.state, "doors", "doors open after the room is clear")
	check(room.doors.size() >= 2, "at least two doors to choose from")
	var first: Array = room.doors[0]
	room.hero.global_position = first[1] + Vector3(0, 0, 0.6)
	await wait_frames(3)
	check_eq(Run3D.room, 1, "walking into a door moves to the next room")
	await wait_seconds(1.0)


func test_boss_room_spawns_the_boss() -> void:
	Run3D.start("kapre", "")
	var room := await _start_3d("boss", "kapre", "relic")
	_godlike(room)
	await _play(room, 3.0)
	check(room.boss != null and room.boss.boss, "the boss appeared")
	room.boss.take_hit(1_000_000, Vector3.ZERO)
	await _play(room, 3.0)
	check(room.state in ["doors", "reward"], "beating the boss ends the fight (state=%s)" % room.state)


func test_sunfire_burns_and_moonlit_slows() -> void:
	var room := await _start_3d()
	Run3D.boons = {"sunfire": true, "moonlit": true}
	var foe: Corrupted3D = room.spawn_enemy("warrior")
	await wait_seconds(3.5)
	room.damage_enemy(foe, 5.0, Vector3.ZERO, "main")
	check(foe.is_burning(), "Sunfire set the foe on fire")
	check(foe._slow_left > 0.0, "Moonlit slowed the foe")


func test_death_ends_the_run_with_diwa() -> void:
	var room := await _start_3d()
	var before := SaveData.diwa
	var runs_before := int(SaveData.records.get("runs", 0))
	Run3D.kills = 40
	room.hero.hurt(1_000_000, room.hero.global_position + Vector3.FORWARD)
	check(room.hero.dead, "hero died")
	await wait_seconds(2.0)
	check(room.results != null and room.results.is_inside_tree(), "the results screen shows")
	check(not Run3D.active, "the run is over")
	check(SaveData.diwa > before, "Diwa was earned")
	check(int(SaveData.records.get("runs", 0)) == runs_before + 1, "the run was recorded")
	check(int(SaveData.records.get("best_kills", 0)) >= 40, "best kills were saved")
	tree.paused = false


func test_mutya_revives_once() -> void:
	var room := await _start_3d()
	Run3D.add_relic("mutya")
	room.hero.hurt(1_000_000, room.hero.global_position)
	check(not room.hero.dead, "Mutya ng Buhay saved the hero")
	check(room.hero.health > 0.0, "with HP left")


func test_enemy_dissolves_after_death() -> void:
	var room := await _start_3d()
	room.to_spawn = 0
	var enemy: Corrupted3D = room.spawn_enemy("minion")
	room.hero.attack_damage = 0.0
	await wait_seconds(3.5)
	enemy.take_hit(1000, Vector3.ZERO)
	check(enemy.dead, "enemy died")
	check(not room.enemies.has(enemy), "dead enemy left the list")
	await wait_seconds(2.0)
	check(not is_instance_valid(enemy), "dead enemy was removed after dissolving")


func test_run_data_is_consistent() -> void:
	for id in Data3D.BOONS:
		var b: Dictionary = Data3D.BOONS[id]
		check(Data3D.DEITIES.has(b["deity"]), "%s has a real deity" % id)
		if b.has("duo"):
			check(Data3D.DEITIES.has(b["duo"]), "%s has a real duo deity" % id)
	for act in Data3D.ACTS:
		check(Corrupted3D.STATS.has(act["boss"]), "boss %s has stats" % act["boss"])
		for kind in act["enemies"]:
			check(Corrupted3D.STATS.has(kind), "enemy %s has stats" % kind)
	# Walk a whole run's doors: never stuck, store before each boss, then a win.
	Run3D.start("santelmo", "kaguluhan")
	Run3D.rng.seed = 4242 # the same door rolls every time
	var steps := 0
	while steps < 40:
		var doors := Run3D.make_doors()
		if doors.is_empty():
			break
		if Run3D.room == Data3D.ROOMS_PER_ACT - 2:
			var has_store := false
			for d in doors:
				has_store = has_store or d["kind"] == "store"
			check(has_store or Run3D.room_kind == "store", "the room before the boss offers the store")
		if Run3D.room_kind == "store":
			for d in doors:
				check(d["kind"] != "store", "never two stores in a row")
		Run3D.enter(doors[0])
		steps += 1
	check_eq(steps, Data3D.ACTS.size() * (Data3D.ROOMS_PER_ACT + 1) - 1, "a full run is 15 rooms")
	Run3D.end()

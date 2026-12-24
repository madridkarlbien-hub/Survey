# Author: Karl Bien Madrid
extends TestCase
## The newer heroes (HeroKits3D): Diwata and Aswang fight, level, use their
## specials, work with boons, and are bought at the altar.

const SCENE := "res://prototype3d/proto_room.tscn"
const NEW_HEROES := ["diwata", "aswang"]


func cleanup() -> void:
	await super()
	SaveData.reset()
	Run3D.end()
	tree.paused = false


func _start(hero: String) -> Node:
	Run3D.start(hero, "")
	Run3D.room_kind = "fight"
	Run3D.reward = "ginto"
	Run3D.twist = ""
	var room: Node = load(SCENE).instantiate()
	tree.root.add_child(room)
	_room = room
	await wait_frames(2)
	room.hero.max_health = 1_000_000
	room.hero.health = 1_000_000
	return room


func _play(room: Node, seconds: float) -> void:
	var left := seconds
	while left > 0.0:
		await wait_frames(1)
		left -= 1.0 / 60.0
		if room.menu.is_open() and not room.menu._cards.is_empty():
			room.menu._pick(room.menu._cards[0][1])


func test_new_heroes_have_complete_data() -> void:
	for id in NEW_HEROES:
		check(Data3D.HEROES.has(id), "%s exists" % id)
		var h: Dictionary = Data3D.HEROES[id]
		for key in ["name", "model", "attack", "special", "special_name", "hp", "speed", "icon", "color", "blurb"]:
			check(h.has(key), "%s has %s" % [id, key])
		check(ResourceLoader.exists("res://prototype3d/models/%s.glb" % h["model"]), "%s model exists" % id)
		check(HeroKits3D.handles_attack(h["attack"]) and HeroKits3D.handles_special(h["special"]), "%s kit is handled" % id)
		check(Meta3D.HERO_COSTS.has(id), "%s costs Diwa" % id)


func test_new_heroes_fight_and_level() -> void:
	for id in NEW_HEROES:
		var room := await _start(id)
		await _play(room, 9.0)
		check(Run3D.kills > 0, "%s killed something (kills=%d)" % [id, Run3D.kills])
		check(Run3D.level > 1 or Run3D.xp > 0 or not room._wisps.is_empty(), "%s earned XP" % id)
		room.gain_xp(Run3D.xp_needed())
		check(room.menu.is_open(), "%s levels up" % id)
		room.menu._pick(room.menu._cards[0][1])
		room.queue_free()
		await wait_frames(2)


func test_diwata_petals_home_and_grove_roots_and_heals() -> void:
	var room := await _start("diwata")
	room.to_spawn = 0
	var hero: Hero3D = room.hero
	var foe: Corrupted3D = room.spawn_enemy("warrior", false, hero.global_position + Vector3(7, 0, 3))
	foe._state = "chase"
	foe.max_health = 10000
	foe.health = 10000
	hero._attack_left = 0.0
	await wait_seconds(1.6)
	check(foe.health < 10000, "homing petals hit a foe off to the side (hp=%d)" % foe.health)
	foe.global_position = hero.global_position + Vector3(2, 0, 0)
	hero.max_health = 100
	hero.health = 50
	hero.special_meter = 1.0
	Input.action_press("special")
	await wait_frames(2)
	Input.action_release("special")
	check(hero.special_meter < 1.0, "the special was used")
	await wait_seconds(0.2)
	check(foe._stun_left > 0.0, "the grove roots foes inside it")
	foe.global_position = hero.global_position + Vector3(25, 0, 0)
	await wait_seconds(2.0)
	check(hero.health > 50, "standing in the grove heals (hp=%d)" % hero.health)


func test_aswang_lifesteal_and_lobo_form() -> void:
	var room := await _start("aswang")
	room.to_spawn = 0
	var hero: Hero3D = room.hero
	var foe: Corrupted3D = room.spawn_enemy("warrior", false, hero.global_position + Vector3(0, 0, 1.6))
	foe._state = "chase"
	foe.max_health = 100000
	foe.health = 100000
	hero.max_health = 200
	hero.health = 100
	HeroKits3D.claw(hero, Vector3(0, 0, 1), 3.0, 120.0, 10.0, false)
	check(foe.health < 100000, "the claw hurts")
	check(hero.health > 100, "the claw heals the Aswang (hp=%.1f)" % hero.health)
	var normal_scale := hero.model.scale.x
	hero.special_meter = 1.0
	Input.action_press("special")
	await wait_frames(2)
	Input.action_release("special")
	await wait_seconds(0.4)
	check(hero.form_left > 0.0, "Lobo form is on")
	check(hero.model.scale.x > normal_scale * 1.2, "the wolf is bigger")
	check(HeroKits3D.attack_haste(hero) > 1.0 and HeroKits3D.move_mult(hero) > 1.0, "the wolf is faster")
	hero.form_left = 0.05
	await wait_seconds(0.5)
	check_eq(hero.form_left, 0.0, "Lobo form ends")
	check(hero.model.scale.x < normal_scale * 1.05, "back to normal size")


func test_boons_and_weapons_work_with_new_heroes() -> void:
	for id in NEW_HEROES:
		var room := await _start(id)
		Run3D.boons = {"sunfire": true, "echo": true}
		Run3D.weapons = {"balisong": 2}
		Run3D.passives = {"lakas": 2, "bilis": 1}
		room.hero.recalc()
		check(room.hero.damage_mult() > 1.2, "%s gets Lakas damage" % id)
		var base := HeroKits3D.base_attack(Data3D.HEROES[id]["attack"])
		check(room.hero.attack_interval < base.x, "%s attacks faster with Bilis" % id)
		var foe: Corrupted3D = room.spawn_enemy("warrior", false, room.hero.global_position + Vector3(0, 0, 1.5))
		foe._state = "chase"
		foe.max_health = 100000
		foe.health = 100000
		await wait_seconds(2.0)
		check(foe.is_burning(), "%s attacks carry Sunfire" % id)
		room.queue_free()
		await wait_frames(2)


func test_new_heroes_unlock_at_the_altar() -> void:
	SaveData.reset()
	for id in NEW_HEROES:
		check(not Meta3D.hero_unlocked(id), "%s starts locked" % id)
		SaveData.diwa = int(Meta3D.HERO_COSTS[id]) - 1
		check(not Meta3D.unlock_hero(id), "%s: too little Diwa" % id)
		SaveData.diwa = int(Meta3D.HERO_COSTS[id])
		check(Meta3D.unlock_hero(id), "%s unlocked" % id)
		check_eq(SaveData.diwa, 0, "%s Diwa spent" % id)
		SaveData.hero3d = id
		check_eq(Meta3D.chosen_hero(), id, "%s can be chosen" % id)
	var codex := Meta3D.codex_entries("heroes")
	check_eq(codex.size(), Data3D.HEROES.size(), "every hero is in the Talaan")

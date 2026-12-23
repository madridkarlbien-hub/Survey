# Author: Karl Bien Madrid
extends TestCase
## Builds in the 3D run: weapon evolutions, every auto weapon (and its evolved
## form) fires and hurts foes, card rarity, new blessings, relics and omens.

const SCENE := "res://prototype3d/proto_room.tscn"


func _start(hero := "santelmo", omen := "") -> Node:
	Run3D.start(hero, omen)
	Run3D.room_kind = "fight"
	Run3D.reward = "ginto"
	Run3D.twist = ""
	Run3D.weapons = {}
	var room: Node = load(SCENE).instantiate()
	tree.root.add_child(room)
	_room = room
	await wait_frames(2)
	room.to_spawn = 0
	room.hero.max_health = 1_000_000
	room.hero.health = 1_000_000
	room.hero.attack_damage = 0.0 # only the weapons deal damage
	return room


func _foes(room: Node, count: int, kind := "warrior", reach := 3.0) -> Array:
	var out: Array = []
	for i in count:
		var a := TAU * i / count
		var foe: Corrupted3D = room.spawn_enemy(kind, false, room.hero.global_position + Vector3(cos(a), 0, sin(a)) * reach)
		foe._timer = 0.0 # skip the rise from the ground
		out.append(foe)
	await wait_frames(3)
	return out


func _damage_dealt(foes: Array) -> float:
	var total := 0.0
	for foe in foes:
		if is_instance_valid(foe) and not foe.dead:
			total += foe.max_health - maxf(0.0, foe.health)
		else:
			total += 1.0 # killed
	return total


func test_evolution_needs_max_level_and_partner() -> void:
	Run3D.start("tikbalang", "")
	Run3D.weapons = {"balisong": 4}
	Run3D.passives = {"liksi": 1}
	check(not Run3D.can_evolve("balisong"), "a Lv 4 weapon cannot evolve")
	Run3D.weapons["balisong"] = 5
	Run3D.passives = {}
	check(not Run3D.can_evolve("balisong"), "no evolution without the paired blessing")
	Run3D.passives = {"liksi": 1}
	check(Run3D.can_evolve("balisong"), "Lv 5 + Liksi can evolve")
	var picks := Run3D.level_choices(3)
	check_eq(picks[0], "evo:balisong", "the evolution card comes first")
	Run3D.take_level_choice("evo:balisong")
	check(Run3D.evolved.has("balisong"), "the weapon evolved")
	check(not "evo:balisong" in Run3D.level_choices(3), "it does not evolve twice")
	for id in Data3D.WEAPONS:
		check(Data3D.EVOLUTIONS.has(id), "%s has an evolution" % id)
		check(Data3D.PASSIVES.has(Data3D.EVOLUTIONS[id]["with"]), "%s pairs with a real blessing" % id)
	Run3D.end()


func test_evolution_card_in_the_level_menu() -> void:
	var room := await _start()
	Run3D.weapons = {"balisong": 5}
	Run3D.passives = {"liksi": 1}
	room.gain_xp(Run3D.xp_needed())
	check(room.menu.is_open(), "level-up menu opened")
	check_eq(room.menu._cards[0][1], "evo:balisong", "the evolution card is offered")
	check_eq((room.menu._cards[0][0] as ChoiceCard).title, "Bagyong Balisong", "with the evolved name")
	room.menu._pick("evo:balisong")
	await wait_frames(3)
	check(Run3D.evolved.has("balisong"), "picking it evolves the weapon")
	check_eq(room.hero.arsenal._knives.size(), 8, "Bagyong Balisong has 8 knives")


func test_weapon_cards_show_evolution_hint() -> void:
	Run3D.start("tikbalang", "")
	var c := Builds3D.card("sumpit", 0)
	check(String(c["body"]).contains("Evolves with Bagsik"), "weapon cards name their partner blessing")
	var rare := Builds3D.card("lakas", 2)
	check(String(rare["body"]).contains("+30%"), "an Epic Lakas card shows the bigger number (%s)" % rare["body"])
	check(rare["tier"] == 2, "Epic cards have tier 2")
	Run3D.end()


func test_every_weapon_fires_and_damages() -> void:
	for evolved in [false, true]:
		for id in Data3D.WEAPONS:
			if id == "agimat":
				continue
			var room := await _start()
			Run3D.weapons = {id: 5}
			if evolved:
				Run3D.evolved = {id: true}
			var foes := await _foes(room, 4)
			await wait_seconds(3.0)
			check(_damage_dealt(foes) > 0.0, "%s%s hurt foes" % [id, " (evolved)" if evolved else ""])
			room.queue_free()
			_room = null
			await wait_frames(2)


func test_agimat_blocks_and_evolved_heals() -> void:
	var room := await _start()
	Run3D.weapons = {"agimat": 5}
	Run3D.evolved = {"agimat": true}
	room.hero.health = 100.0
	await wait_frames(3)
	room.hero.hurt(50.0, room.hero.global_position + Vector3.FORWARD)
	check(room.hero.health >= 100.0, "the evolved ward blocked the hit and healed")


func test_rarity_makes_cards_stronger() -> void:
	Run3D.start("tikbalang", "")
	Run3D.take_level_choice("lakas", 2)
	check(is_equal_approx(Run3D.plv("lakas"), 2.0), "an Epic blessing counts as 2 levels")
	Run3D.take_level_choice("sibat", 1)
	check(is_equal_approx(Run3D.weapon_mult("sibat"), 1.15), "a Rare weapon card adds 15% damage")
	var counts := [0, 0, 0]
	for i in 2000:
		counts[Run3D.roll_rarity()] += 1
	check(counts[0] > counts[1] and counts[1] > counts[2] and counts[2] > 0, "Common > Rare > Epic (%s)" % str(counts))
	Run3D.add_relic("diwata")
	var cards := Builds3D.level_cards(["lakas", "bilis", "lawak"])
	var best := 0
	for c in cards:
		best = maxi(best, int(c["tier"]))
	check(best >= 1, "Laso ng Diwata guarantees a Rare card")
	Run3D.end()


func test_new_blessings_apply() -> void:
	var room := await _start()
	var before: float = room.hero.damage_taken
	Run3D.passives = {"kalasag": 2, "bagsik": 1, "dami": 1}
	room.hero.recalc()
	check(room.hero.damage_taken < before, "Kalasag lowers damage taken")
	check(Run3D.weapon_mult("kidlat") > 1.1, "Bagsik raises weapon damage")
	Run3D.weapons = {"anito": 1}
	await wait_frames(3)
	check_eq(room.hero.arsenal._spirits.size(), 2, "Dami adds a second anito spirit")
	Run3D.passives = {"dami": 2}
	check(not "dami" in Run3D.level_choices(30), "Dami stops at its max level")


func test_relics_apply() -> void:
	var room := await _start()
	# Kampilan: a fifth weapon slot.
	Run3D.weapons = {"balisong": 1, "kidlat": 1, "sibat": 1, "apoy": 1}
	var new_weapon := false
	for i in 30:
		for id in Run3D.level_choices(3):
			new_weapon = new_weapon or (id in Data3D.WEAPONS and not Run3D.weapons.has(id))
	check(not new_weapon, "4 weapons fill the slots")
	Run3D.add_relic("kampilan")
	for i in 30:
		for id in Run3D.level_choices(3):
			new_weapon = new_weapon or (id in Data3D.WEAPONS and not Run3D.weapons.has(id))
	check(new_weapon, "Kampilan opens a fifth slot")
	Run3D.weapons = {}
	# Tari: every 8th hit is a crit (shown as a big yellow number is hard to read, so count damage).
	Run3D.add_relic("tari")
	room.hero.crit = 0.0
	var foe: Corrupted3D = (await _foes(room, 1, "warrior"))[0]
	foe.max_health = 100000.0
	foe.health = 100000.0
	room._hit_count = 0
	for i in 8:
		room.damage_enemy(foe, 10.0, Vector3.ZERO, "main", false)
	check(foe.health < 100000.0 - 80.0 - 5.0, "the 8th hit was a critical hit (%.0f)" % foe.health)
	# Matang Pusa: burning foes take more.
	Run3D.add_relic("pusa")
	room._hit_count = 1
	var hp := foe.health
	foe.ignite(0.0, 5.0)
	room.damage_enemy(foe, 10.0, Vector3.ZERO, "main", false)
	check(hp - foe.health > 13.0, "Matang Pusa: +40% on a burning foe")
	# Kayamanan: ginto is damage.
	var dm: float = room.hero.damage_mult()
	Run3D.add_relic("kayamanan")
	Run3D.ginto = 100
	check(room.hero.damage_mult() > dm * 1.15, "Kayamanan turns ginto into damage")
	# Bakas ng Apoy: dashing leaves fire.
	Run3D.add_relic("bakas")
	room.hero.try_dash(Vector3.RIGHT)
	await wait_frames(8)
	check(not room.hero.arsenal._trail.is_empty(), "dashing left a fire trail")
	# Ugat ng Balete: kills root nearby foes.
	Run3D.add_relic("balete")
	var pair := await _foes(room, 2, "minion", 0.8)
	(pair[0] as Corrupted3D).take_hit(1e9, Vector3.ZERO)
	check((pair[1] as Corrupted3D)._stun_left > 0.0, "a kill rooted the foe next to it")


func test_new_omens() -> void:
	Run3D.start("kapre", "adarna")
	check_eq(Run3D.weapons.size(), 1, "Awit ng Adarna starts with a weapon")
	Run3D.start("kapre", "tadhana")
	check_eq(Run3D.rerolls, 0, "Tadhana starts with no rerolls")
	check_eq(Builds3D.choice_count(), 4, "Tadhana shows 4 cards")
	Run3D.end()

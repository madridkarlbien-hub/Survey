# Author: Karl Bien Madrid
extends TestCase
## Kaluwalhatian (3D hub) and the meta loop: buying shrine upgrades, unlocking
## heroes, upgrades applying in a run, Lagim, the codex, hub -> run -> hub,
## and old saves loading.

const HUB3D := "res://prototype3d/hub3d.tscn"
const ROOM3D := "res://prototype3d/proto_room.tscn"


func cleanup() -> void:
	await super()
	SaveData.reset()
	Run3D.end()
	tree.paused = false


func _load(path: String) -> Node:
	var scene: Node = load(path).instantiate()
	tree.root.add_child(scene)
	_room = scene
	await wait_frames(2)
	return scene


func test_shrine_matches_2d_amounts() -> void:
	for id in ["max_health", "attack_damage", "move_speed", "room_clear_heal", "second_life"]:
		var old: MetaUpgradeData = SaveData.SHRINE.find(id)
		check(old != null, "%s exists in the 2D shrine" % id)
		if old:
			check_eq(float(Meta3D.SHRINE[id]["amount"]), old.amount_per_level, "%s amount matches the 2D shrine" % id)
			check_eq(Meta3D.max_level(id), old.max_level(), "%s max level matches" % id)


func test_buying_upgrades() -> void:
	SaveData.reset()
	SaveData.diwa = 6
	check(Meta3D.buy("max_health"), "a first loss (6 Diwa) buys Tibay rank 1")
	check_eq(SaveData.diwa, 0, "Diwa spent")
	check_eq(Meta3D.level("max_health"), 1, "rank 1")
	check(not Meta3D.buy("max_health"), "no Diwa, no second rank")
	SaveData.diwa = 10000
	for i in 10:
		Meta3D.buy("dash")
	check_eq(Meta3D.level("dash"), 1, "one-rank upgrade stops at 1")
	check_eq(Meta3D.cost("dash"), -1, "maxed cost is -1")
	check(Meta3D.shrine_total() >= 1000 and Meta3D.shrine_total() <= 1800, "full shrine costs about 15-25 runs (%d)" % Meta3D.shrine_total())


func test_upgrades_apply_in_run() -> void:
	SaveData.reset()
	SaveData.levels = {"max_health": 2, "reroll": 2, "ginto": 1, "dash": 1, "choice": 1, "xp": 1}
	Run3D.start("tikbalang", "")
	check_eq(Run3D.rerolls, 4, "2 base + 2 shrine rerolls")
	check_eq(Run3D.ginto, 20, "starting ginto")
	check_eq(Builds3D.choice_count(), 4, "one more level-up card")
	var room: Node = await _load(ROOM3D)
	check_eq(room.hero.max_health, float(Data3D.HEROES["tikbalang"]["hp"]) + 20.0, "Tibay adds max HP")
	check_eq(room.hero.max_dash_charges, 3, "Pakpak adds a dash")
	check(absf(room.hero.xp_mult - 1.06) < 0.001, "Talino adds 6%% experience")


func test_second_life_revives_once() -> void:
	SaveData.reset()
	SaveData.levels = {"second_life": 1}
	Run3D.start("kapre", "")
	var room: Node = await _load(ROOM3D)
	room.hero.hurt(1_000_000, room.hero.global_position)
	check(not room.hero.dead, "Pangalawang Buhay saved the hero")
	check(absf(room.hero.health - room.hero.max_health * 0.3) < 0.5, "with 30% HP")
	room.hero._hurt_safe = 0.0
	room.hero.hurt(1_000_000, room.hero.global_position)
	check(room.hero.dead, "only once per run")


func test_lagim_and_diwa() -> void:
	SaveData.reset()
	SaveData.lagim3d = ["balat", "hukbo"]
	check(Meta3D.chosen_lagim().is_empty(), "Lagim is locked before the first win")
	SaveData.records = {"wins": 1}
	check_eq(Meta3D.heat_of(Meta3D.chosen_lagim()), 3, "heat counts after a win")
	Run3D.start("tikbalang", "", Meta3D.chosen_lagim())
	Run3D.kills = 120
	Run3D.rooms_cleared = 4
	var base := 5 + 10 + 8
	check_eq(Run3D.diwa_earned(), int(round(base * 1.45)), "heat 3 gives +45% Diwa")
	check_eq(Meta3D.foe_hp_mult(false), 1.3, "Makapal na Balat")
	check_eq(Meta3D.foe_count_mult(), 1.25, "Hukbo ng Gabi")
	Run3D.start("tikbalang", "", ["dukha"])
	check_eq(Run3D.rerolls, 0, "Dukha: no rerolls")
	Run3D.start("tikbalang", "")
	check_eq(Meta3D.heat(), 0, "a plain run has no heat")


func test_unlocking_heroes() -> void:
	SaveData.reset()
	check(Meta3D.hero_unlocked("tikbalang") and Meta3D.hero_unlocked("sigbin"), "two heroes are free")
	check(not Meta3D.hero_unlocked("santelmo") and not Meta3D.hero_unlocked("kapre"), "two heroes are locked")
	SaveData.hero3d = "kapre"
	check_eq(Meta3D.chosen_hero(), "tikbalang", "a locked pick falls back to Tikbalang")
	SaveData.diwa = 59
	check(not Meta3D.unlock_hero("santelmo"), "too little Diwa")
	SaveData.diwa = 60
	check(Meta3D.unlock_hero("santelmo"), "unlocked")
	check_eq(SaveData.diwa, 0, "paid")
	check(Meta3D.hero_unlocked("santelmo"), "Santelmo is playable")


func test_codex_records_a_run() -> void:
	SaveData.reset()
	Run3D.start("tikbalang", "")
	Run3D.weapons = {"balisong": 5}
	Run3D.evolved = {"balisong": true}
	Run3D.boons = {"sunfire": true}
	Run3D.relics = ["mutya"]
	Run3D.seen_foes = {"minion": true, "tiyanak_spawn": true, "kalansay": true}
	check_eq(Meta3D.record_run(), 8, "eight new entries (the hero played too)")
	check(Meta3D.discovered("weapons", "balisong"), "weapon")
	check(Meta3D.discovered("evolutions", "balisong"), "evolution")
	check(Meta3D.discovered("foes", "tiyanak"), "little tiyanak counts as tiyanak")
	check(Meta3D.discovered("bosses", "kalansay"), "boss")
	check(not Meta3D.discovered("relics", "buwaya"), "unmet relic stays ???")
	check_eq(Meta3D.record_run(), 0, "nothing new the second time")
	var count := Meta3D.codex_count()
	check(count.y > 60 and count.x == 8, "codex totals (%d / %d)" % [count.x, count.y])


func test_spawned_foes_are_seen() -> void:
	SaveData.reset()
	Run3D.start("tikbalang", "")
	Run3D.room_kind = "fight"
	var room: Node = await _load(ROOM3D)
	room.spawn_enemy("rogue")
	check(Run3D.seen_foes.has("rogue"), "spawning a foe marks it seen")


func test_old_save_loads() -> void:
	SaveData.reset()
	var path := "user://test_old_save.json"
	var file := FileAccess.open(path, FileAccess.WRITE)
	file.store_string(JSON.stringify({"diwa": 77, "runs": 4, "levels": {"max_health": 1}, "records": {"runs": 3}}))
	file.close()
	var old_path := SaveData.save_path
	SaveData.save_path = path
	SaveData.load_game()
	check_eq(SaveData.diwa, 77, "Diwa kept")
	check_eq(SaveData.hero3d, "tikbalang", "default hero")
	check_eq(SaveData.omen3d, "", "no omen")
	check(SaveData.codex.is_empty() and SaveData.heroes3d.is_empty() and SaveData.lagim3d.is_empty(), "new fields default empty")
	check_eq(SaveData.best_heat3d, -1, "no heat record")
	# New fields round-trip.
	SaveData.codex = {"weapons": ["kidlat"]}
	SaveData.heroes3d = ["kapre"]
	SaveData.omen3d = "pula"
	SaveData.save_game()
	SaveData.reset()
	SaveData.load_game()
	check(Meta3D.discovered("weapons", "kidlat"), "codex saved")
	check(Meta3D.hero_unlocked("kapre"), "hero unlock saved")
	check_eq(SaveData.omen3d, "pula", "omen saved")
	DirAccess.remove_absolute(ProjectSettings.globalize_path(path))
	SaveData.save_path = old_path


func test_hub_builds_and_walks() -> void:
	SaveData.reset()
	var hub: Node = await _load(HUB3D)
	check(hub.hero != null, "the hero stands in the hub")
	check(not Run3D.active, "no run while in the hub")
	hub.hero.global_position = Vector3(0, 0, 30)
	await wait_frames(2)
	check(Vector2(hub.hero.global_position.x, hub.hero.global_position.z).length() < hub.RADIUS, "kept on the platform")
	hub.hero.global_position = hub.STATIONS["shrine"]["pos"] + Vector3(0, 0, 2.0)
	await wait_frames(2)
	check_eq(hub.near, "shrine", "standing at the shrine")
	SaveData.diwa = 100
	hub.open_station("shrine")
	if hub.talk.is_open(): # Bathala greets you first (Lore3D); closing opens the shrine
		hub.talk.close()
	check(hub.menu.is_open(), "the shrine opens a card menu")
	hub.menu._pick("max_health")
	check_eq(Meta3D.level("max_health"), 1, "bought from the hub")
	hub.menu.close()
	hub.open_station("codex")
	check(hub.codex.is_open(), "the Talaan opens")
	hub.codex.close()
	hub.open_station("heroes")
	SaveData.diwa = 200
	hub.menu._pick("kapre")
	check(Meta3D.hero_unlocked("kapre") and SaveData.hero3d == "kapre", "kapre bought and chosen at the altar")
	check_eq(Run3D.hero_id, "kapre", "the walking hero changed")
	await wait_frames(2)


func test_hub_to_run_to_hub() -> void:
	SaveData.reset()
	SaveData.omen3d = "higante"
	var hub: Node = await _load(HUB3D)
	tree.current_scene = hub
	hub.start_run()
	check(Run3D.active, "the gate starts a run")
	check_eq(Run3D.omen, "higante", "with the hub's omen")
	await wait_frames(3)
	var room: Node = tree.current_scene
	check(room != null and room.has_method("gain_xp"), "the run room loaded")
	if room == null or not room.has_method("gain_xp"):
		return
	_room = room
	Run3D.kills = 30
	Run3D.weapons = {"kidlat": 1}
	room.hero.hurt(1_000_000, room.hero.global_position)
	await wait_seconds(2.0)
	var results: Results3D = room.results
	check(results != null and results.is_inside_tree(), "results show")
	if results:
		check(results._play.text.contains("Kaluwalhatian"), "results offer the way back to the hub")
		results._play.pressed.emit()
		await wait_frames(3)
		check(tree.current_scene != null and tree.current_scene.scene_file_path == HUB3D, "back in Kaluwalhatian")
		_room = tree.current_scene
	check(not SaveData.codex.is_empty(), "the run was written in the Talaan")


func test_room_without_run_goes_to_hub() -> void:
	Run3D.end()
	var room: Node = load(ROOM3D).instantiate()
	tree.root.add_child(room)
	tree.current_scene = room
	_room = room
	await wait_frames(3)
	var path: String = tree.current_scene.scene_file_path if tree.current_scene else "none"
	check_eq(path, HUB3D, "no run: the room sends you to the hub")
	_room = tree.current_scene

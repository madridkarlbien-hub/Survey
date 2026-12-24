# Author: Karl Bien Madrid
extends TestCase
## Mga Gawa (Achievements3D): the list is sound (stable unique ids, sane
## Diwa), deeds unlock once and pay once, old saves load, run events unlock
## the right deeds, the watcher sees rooms clear in a real run, toasts show
## without pausing, and the Talaan has a Mga Gawa page.

const ROOM3D := "res://prototype3d/proto_room.tscn"
const HUB3D := "res://prototype3d/hub3d.tscn"


func cleanup() -> void:
	await super()
	Achievements3D.toasts.clear()
	Achievements3D.begin_run()
	SaveData.reset()
	Run3D.end()
	tree.paused = false


func _load(path: String) -> Node:
	var scene: Node = load(path).instantiate()
	tree.root.add_child(scene)
	_room = scene
	await wait_frames(3)
	return scene


func test_list_is_sound() -> void:
	var ids := {}
	var regex := RegEx.create_from_string("^[a-z0-9_]+$")
	for a: Dictionary in Achievements3D.LIST:
		var id: String = a["id"]
		check(not ids.has(id), "id %s is unique" % id)
		ids[id] = true
		check(regex.search(id) != null, "id %s is a stable snake_case key (Steam: %s)" % [id, Achievements3D.steam_name(id)])
		check(str(a["name"]) != "" and str(a["desc"]).length() > 10, "%s has a name and a hint" % id)
		check(Achievements3D.GROUPS.has(a["group"]), "%s has a known group" % id)
		check(int(a["diwa"]) >= 0 and int(a["diwa"]) <= 35, "%s pays a small reward" % id)
		if a.has("hero"):
			check(Data3D.HEROES.has(a["hero"]), "%s names a real hero" % id)
	check(ids.size() >= 28 and ids.size() <= 36, "about 30 deeds (%d)" % ids.size())
	for hero in Data3D.HEROES:
		check(ids.has("win_" + hero), "a win deed for %s" % hero)
	for need in ["first_win", "triple_evo", "flawless_room", "speed_boss", "heat_3", "heat_5", "heat_7", "codex_full", "kills_10000", "no_store", "meet_gods"]:
		check(ids.has(need), "has %s" % need)
	# Economy: rewards stay a small share of everything Diwa buys.
	var buy_all := Meta3D.shrine_total()
	for id in Meta3D.HERO_COSTS:
		buy_all += int(Meta3D.HERO_COSTS[id])
	check(Achievements3D.total_diwa() <= buy_all * 0.3, "all rewards (%d) under 30%% of the meta (%d)" % [Achievements3D.total_diwa(), buy_all])


func test_unlock_once_pays_once_and_saves() -> void:
	SaveData.reset()
	SaveData.diwa = 0
	check(Achievements3D.unlock("first_win"), "unlocks")
	check_eq(SaveData.diwa, int(Achievements3D.info("first_win")["diwa"]), "pays its Diwa")
	check(not Achievements3D.unlock("first_win"), "only once")
	check_eq(SaveData.diwa, int(Achievements3D.info("first_win")["diwa"]), "pays only once")
	check(not Achievements3D.unlock("no_such_deed"), "unknown ids are ignored")
	check_eq(Achievements3D.toasts, ["first_win"], "one toast queued")
	SaveData.load_game()
	check(Achievements3D.is_unlocked("first_win"), "saved and loaded")
	check_eq(Achievements3D.unlocked_count(), 1, "one deed done")


func test_old_save_without_gawa_loads() -> void:
	var file := FileAccess.open(SaveData.save_path, FileAccess.WRITE)
	file.store_string(JSON.stringify({"diwa": 42, "runs": 3, "codex": {"weapons": ["kidlat"]}}))
	file.close()
	SaveData.load_game()
	check_eq(SaveData.diwa, 42, "old Diwa kept")
	check_eq(Achievements3D.unlocked_count(), 0, "no deeds yet")
	check_eq(Achievements3D.progress("kills_1000"), Vector2i(0, 1000), "counters start at zero")
	file = FileAccess.open(SaveData.save_path, FileAccess.WRITE)
	file.store_string(JSON.stringify({"diwa": 1, "gawa3d": "broken"}))
	file.close()
	SaveData.load_game()
	check_eq(Achievements3D.unlocked_count(), 0, "a damaged gawa3d entry falls back to empty")


func test_room_deeds() -> void:
	SaveData.reset()
	Achievements3D.begin_run()
	Achievements3D.begin_room()
	Achievements3D.on_hero_hurt()
	Achievements3D.room_cleared("fight", 0, null)
	check(Achievements3D.is_unlocked("first_room"), "first room")
	check(not Achievements3D.is_unlocked("flawless_room"), "hurt: not flawless")
	Achievements3D.begin_room()
	Achievements3D.room_cleared("store", 0, null)
	check(not Achievements3D.is_unlocked("flawless_room"), "a store is not a fight")
	Achievements3D.begin_room()
	Achievements3D.room_cleared("survive", 1, null)
	check(Achievements3D.is_unlocked("flawless_room"), "unhurt survival room")
	# Bosses.
	Achievements3D.begin_room()
	Achievements3D.run["boss_time"] = 45.0
	Achievements3D.room_cleared("boss", 0, null)
	check(Achievements3D.is_unlocked("first_boss") and Achievements3D.is_unlocked("flawless_boss"), "first boss, unhurt")
	check(not Achievements3D.is_unlocked("speed_boss"), "only the act-3 boss counts for speed")
	Achievements3D.begin_room()
	Achievements3D.run["boss_time"] = 75.0
	Achievements3D.room_cleared("boss", 2, null)
	check(not Achievements3D.is_unlocked("speed_boss"), "75 s is too slow")
	Achievements3D.begin_room()
	Achievements3D.run["boss_time"] = 58.0
	Achievements3D.room_cleared("boss", 2, null)
	check(Achievements3D.is_unlocked("speed_boss"), "act-3 boss under 60 s")


func test_run_end_deeds() -> void:
	SaveData.reset()
	Run3D.start("sigbin", "", ["balat", "pangil", "hari"])
	Achievements3D.begin_run()
	check_eq(Meta3D.heat(), 3, "heat 3 run")
	Run3D.kills = 120
	Run3D.time = 600.0
	Run3D.evolved = {"a": true, "b": true, "c": true}
	Achievements3D.run_ended(true)
	for id in ["first_win", "win_sigbin", "heat_3", "no_store", "fast_win", "triple_evo", "first_evolution"]:
		check(Achievements3D.is_unlocked(id), "%s after a heat-3 win" % id)
	for id in ["heat_5", "win_kapre", "win_all_heroes"]:
		check(not Achievements3D.is_unlocked(id), "not %s" % id)
	check_eq(Achievements3D.stat("kills"), 120, "kills added once")
	check_eq(Achievements3D.progress("win_all_heroes"), Vector2i(1, 6), "1 of 6 heroes won with")
	# A slow win after shopping: no store / speed deeds.
	SaveData.reset()
	Run3D.start("kapre", "")
	Achievements3D.begin_run()
	Achievements3D.flag("bought")
	Run3D.time = 900.0
	Achievements3D.run_ended(true)
	check(not Achievements3D.is_unlocked("no_store"), "bought in the store")
	check(not Achievements3D.is_unlocked("fast_win"), "15 min is not fast")
	check(Achievements3D.is_unlocked("win_kapre"), "a Kapre win")
	# A loss counts kills but no wins.
	SaveData.reset()
	Run3D.start("kapre", "")
	Run3D.kills = 30
	Achievements3D.run_ended(false)
	check(not Achievements3D.is_unlocked("first_win"), "a loss is not a win")
	check_eq(Achievements3D.stat("kills"), 30, "a loss still counts kills")
	# All six heroes.
	SaveData.reset()
	for hero in Data3D.HEROES:
		Run3D.start(hero, "")
		Achievements3D.run_ended(true)
	check(Achievements3D.is_unlocked("win_all_heroes"), "won with every hero")


func test_counters_and_live_checks() -> void:
	SaveData.reset()
	SaveData.gawa3d = {"stats": {"kills": 9990}}
	Run3D.start("tikbalang", "")
	Run3D.kills = 5
	Achievements3D.check_run()
	check(Achievements3D.is_unlocked("kills_1000"), "1,000 lifetime kills")
	check(not Achievements3D.is_unlocked("kills_10000"), "not yet 10,000")
	Run3D.kills = 10
	Run3D.ginto = 320
	Run3D.relics = ["a", "b", "c", "d", "e", "f"]
	for id in Data3D.BOONS:
		if Data3D.BOONS[id].has("duo"):
			Run3D.boons[id] = true
			break
	Achievements3D.check_run()
	for id in ["kills_10000", "rich", "relics_6", "first_duo"]:
		check(Achievements3D.is_unlocked(id), "%s during the run" % id)


func test_meta_deeds() -> void:
	SaveData.reset()
	for e in Meta3D.codex_entries("deities"):
		Meta3D.discover("deities", e["id"])
	SaveData.levels = {"max_health": 1}
	Achievements3D.check_meta()
	check(Achievements3D.is_unlocked("meet_gods"), "spoke with every god")
	check(Achievements3D.is_unlocked("first_shrine"), "bought at the shrine")
	check(not Achievements3D.is_unlocked("codex_full"), "Talaan not full yet")
	for c in Meta3D.CODEX:
		for e in Meta3D.codex_entries(c[0]):
			Meta3D.discover(c[0], e["id"])
	SaveData.heroes3d = Meta3D.HERO_COSTS.keys()
	Achievements3D.check_meta()
	for id in ["codex_half", "codex_full", "all_evolutions", "all_heroes"]:
		check(Achievements3D.is_unlocked(id), "%s" % id)


func test_watcher_and_toast_in_a_real_run() -> void:
	SaveData.reset()
	Run3D.start("tikbalang", "")
	Run3D.room_kind = "fight"
	Run3D.reward = "ginto"
	Run3D.twist = ""
	var toast: AchievementToast3D = tree.root.get_node("Platform").toast
	toast.current = ""
	Achievements3D.toasts.clear()
	var room := await _load(ROOM3D)
	room.to_spawn = 0
	check(room.get_node_or_null("Achievements") != null, "the run room has a watcher")
	room.hero.hurt(5.0, room.hero.global_position + Vector3.RIGHT)
	check(Achievements3D.run["hurt"], "Hero3D.hurt tells the deeds")
	Run3D.rooms_cleared += 1
	await wait_frames(2)
	check(Achievements3D.is_unlocked("first_room"), "the watcher saw the room clear")
	check(not Achievements3D.is_unlocked("flawless_room"), "the hero was hurt in it")
	await wait_frames(2)
	check_eq(toast.current, "first_room", "the toast shows the deed")
	check(not tree.paused, "and does not pause the game")
	check(toast.process_mode == Node.PROCESS_MODE_ALWAYS, "it plays over paused menus too")
	room.menu.open("Level up!", "", [{"id": "x", "title": "X"}], func(_id: String) -> void: pass)
	await wait_frames(2)
	check(tree.paused and toast.current != "", "it keeps showing over a menu")
	room.menu.close()


func test_store_purchase_flags_the_run() -> void:
	SaveData.reset()
	Run3D.start("tikbalang", "")
	Run3D.room_kind = "store"
	Run3D.reward = "store"
	Run3D.twist = ""
	var room := await _load(ROOM3D)
	Achievements3D.begin_run()
	Run3D.ginto = 999
	room._stock = [{"id": "heal", "price": 10}]
	room._on_store_pick("heal")
	check(Achievements3D.run["bought"], "buying marks the run")
	room.menu.close()


func test_talaan_has_mga_gawa_page() -> void:
	SaveData.reset()
	Achievements3D.unlock("first_room")
	var hub := await _load(HUB3D)
	check(hub.get_node_or_null("Achievements") != null, "the hub has a watcher")
	hub.codex.open_gawa()
	await wait_frames(2)
	check(hub.codex.is_gawa(), "the Mga Gawa tab opens")
	check_eq(hub.codex.entries().size(), Achievements3D.LIST.size(), "every deed is listed")
	check(hub.codex._tab_w() * hub.codex.tab_count() <= hub.codex._page.size.x, "all tabs fit the screen")
	check_eq(AchievementsPage3D.cell_at(hub.codex._page.size, AchievementsPage3D.origin(hub.codex._page.size) + Vector2(10, 10)), 0, "clicking the first medallion selects it")
	hub.codex.close()

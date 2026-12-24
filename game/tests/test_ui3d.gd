# Author: Karl Bien Madrid
extends TestCase
## The 3D run's UI: settings save and reload, first-time tips show once,
## the pause menu pauses and its pages work, the results screen shows the
## build, damage and new records, and card text highlights numbers.

const SCENE := "res://prototype3d/proto_room.tscn"


func _start(kind := "fight") -> Node:
	Run3D.start("tikbalang", "")
	Run3D.room_kind = kind
	Run3D.reward = "ginto"
	Run3D.twist = ""
	var room: Node = load(SCENE).instantiate()
	tree.root.add_child(room)
	_room = room
	await wait_frames(2)
	return room


func test_settings_save_and_load() -> void:
	var old := [SaveData.music_volume, SaveData.sfx_volume, SaveData.screen_shake, SaveData.low_effects, SaveData.show_damage_numbers]
	SaveData.music_volume = 0.25
	SaveData.sfx_volume = 0.4
	SaveData.screen_shake = false
	SaveData.low_effects = true
	SaveData.show_damage_numbers = false
	SaveData.save_game()
	SaveData.music_volume = 1.0
	SaveData.show_damage_numbers = true
	SaveData.load_game()
	check(is_equal_approx(SaveData.music_volume, 0.25), "music volume reloads")
	check(is_equal_approx(SaveData.sfx_volume, 0.4), "effects volume reloads")
	check(not SaveData.screen_shake, "screen shake reloads")
	check(SaveData.low_effects, "low effects reloads")
	check(not SaveData.show_damage_numbers, "damage numbers setting reloads")
	SaveData.music_volume = old[0]
	SaveData.sfx_volume = old[1]
	SaveData.screen_shake = old[2]
	SaveData.low_effects = old[3]
	SaveData.show_damage_numbers = old[4]
	SaveData.save_game()


func test_pause_menu_settings_change_save_data() -> void:
	var room := await _start()
	room.pause_menu.open()
	check(tree.paused, "pausing stops the game")
	check(room.pause_menu.is_open(), "the pause menu shows")
	room.pause_menu.show_page("settings")
	(room.pause_menu.sliders["music"] as HSlider).value = 0.3
	check(is_equal_approx(SaveData.music_volume, 0.3), "the music slider sets the volume")
	var was: bool = SaveData.show_damage_numbers
	(room.pause_menu.toggles["numbers"] as CheckButton).button_pressed = not was
	check(SaveData.show_damage_numbers == not was, "the damage numbers toggle works")
	(room.pause_menu.toggles["numbers"] as CheckButton).button_pressed = was
	room.pause_menu.show_page("howto")
	check(room.pause_menu.page == "howto", "how to play opens")
	room.pause_menu.close()
	check(not tree.paused, "resume unpauses")
	SaveData.music_volume = 0.6
	SaveData.save_game()


func test_tips_show_once() -> void:
	SaveData.hints_seen = []
	var room := await _start()
	await wait_frames(3)
	check(room.tips.current == "move", "the move tip shows in the first room")
	check(Tips3D.seen("move"), "it is remembered at once")
	check("move" in SaveData.hints_seen, "in the save")
	check(not room.tips.tip("move"), "a seen tip never queues again")
	room.tips.current = ""
	room.hero.special_meter = 1.0
	await wait_frames(3)
	check(room.tips.current == "special", "the special tip shows when the meter fills")
	room.tips.current = ""
	await wait_frames(3)
	check(room.tips.current != "special", "and only once")


func test_results_screen_shows_build_and_records() -> void:
	var room := await _start()
	SaveData.records = {"runs": 3, "best_kills": 5, "best_rooms": 1}
	Run3D.kills = 99
	Run3D.weapons = {"balisong": 5}
	Run3D.evolved = {"balisong": true}
	Run3D.passives = {"liksi": 2}
	Run3D.boons = {"sunfire": true}
	Run3D.relics = ["mutya"]
	Results3D.reset()
	Results3D.track("weapon", 120.0)
	Results3D.track("burn", 30.0)
	room.give_up()
	await wait_seconds(2.0)
	var r: Results3D = room.results
	check(r != null and r.is_inside_tree(), "results show after giving up")
	if r == null:
		return
	check(r.has_record("most foes slain"), "a new kills record is called out")
	check(r.items.size() == 4, "the build lists weapon, blessing, boon and relic")
	check(r.items[0]["evolved"], "the evolved weapon is marked")
	check(is_equal_approx(float(Results3D.damage["Weapons"]), 120.0), "weapon damage is tracked")
	check(Results3D.damage.has("Boons & burns"), "burns are grouped with boons")
	check(r._play.text.contains("Kaluwalhatian"), "there is a Return to Kaluwalhatian button")
	tree.paused = false


func test_damage_is_tracked_in_a_fight() -> void:
	var room := await _start()
	Results3D.reset()
	var foe: Corrupted3D = room.spawn_enemy("minion", false, room.hero.global_position + Vector3(3, 0, 0))
	await wait_frames(2)
	room.damage_enemy(foe, 5.0, Vector3.ZERO, "main")
	check(float(Results3D.damage.get("Attacks", 0.0)) > 0.0, "main attack damage is counted")


func test_rich_text_highlights_numbers() -> void:
	check(UI3D.is_number_word("+15%"), "+15% is a number word")
	check(UI3D.is_number_word("x3"), "x3 is a number word")
	check(not UI3D.is_number_word("damage"), "words are not")
	var lines: Array = UI3D.wrap_lines(UI3D.BODY_FONT, "one two three four five six seven", 60.0, 17)
	check(lines.size() > 1, "long text wraps")
	check(Array(Tips3D._parts("Press [Q] now")) == ["Press ", "[Q]", " now"], "tips split out key caps")


func test_build_items_and_pips() -> void:
	Run3D.start("tikbalang", "")
	Run3D.weapons = {"kidlat": 3}
	Run3D.passives = {"lakas": 2}
	var items := UI3D.build_items()
	check(items.size() == 2, "weapon and blessing listed")
	check(int(items[0]["level"]) == 3 and int(items[0]["max"]) == 5, "weapon level out of 5")
	check(String(items[1]["desc"]).contains("30"), "blessing shows its total (+30% damage)")
	Run3D.end()

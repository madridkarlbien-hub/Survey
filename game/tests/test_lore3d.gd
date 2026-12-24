# Author: Karl Bien Madrid
extends TestCase
## The story layer (Lore3D, Dialogue3D, StoryCard3D): the gods' lines react to
## the saved state and are shown once, old saves load, boss intros and act
## cards never pause or block the run, and every Talaan entry has lore.

const HUB3D := "res://prototype3d/hub3d.tscn"
const ROOM3D := "res://prototype3d/proto_room.tscn"


func cleanup() -> void:
	await super()
	Fx.hitstop_enabled = false
	SaveData.reset()
	Lore3D.spoken_this_visit = {}
	Run3D.end()
	tree.paused = false


func _load(path: String) -> Node:
	var scene: Node = load(path).instantiate()
	tree.root.add_child(scene)
	_room = scene
	await wait_frames(2)
	return scene


func _fresh() -> void:
	SaveData.reset()
	Lore3D.spoken_this_visit = {}


func test_lines_are_short_unique_and_plentiful() -> void:
	var ids := {}
	for speaker in Lore3D.LINES:
		var lines: Array = Lore3D.LINES[speaker]
		check(Lore3D.SPEAKERS.has(speaker), "%s has a portrait" % speaker)
		if speaker != "bathala":
			check(lines.size() >= 15 and lines.size() <= 28, "%s has 15-25 lines (%d)" % [speaker, lines.size()])
		for line: Dictionary in lines:
			check(not ids.has(line["id"]), "line id %s is unique" % line["id"])
			ids[line["id"]] = true
			var t: String = line["t"]
			check(t.length() <= 190, "%s fits the box (%d chars)" % [line["id"], t.length()])
			var sentences := t.count(". ") + t.count("! ") + t.count("? ") + 1
			check(sentences <= 4, "%s is short (%d sentences)" % [line["id"], sentences])


func test_first_visit_then_once_per_visit() -> void:
	_fresh()
	check(Lore3D.has_fresh("apolaki"), "a new god has something to say")
	check_eq(Lore3D.speak("apolaki"), Lore3D.LINES["apolaki"][0]["t"], "the first meeting line")
	check(Lore3D.seen("apo_first"), "first line saved as seen")
	check(not Lore3D.has_fresh("apolaki"), "only one new line per visit")
	var idle := Lore3D.speak("apolaki")
	check(idle != "" and not Lore3D.seen(idle), "then an idle line")
	check(Meta3D.discovered("deities", "apolaki"), "talking writes the god into the Talaan")
	Lore3D.spoken_this_visit = {}
	check(Lore3D.fresh_line("apolaki").get("id", "") != "apo_first", "the first line never repeats")


func test_lines_react_to_the_last_run() -> void:
	_fresh()
	Lore3D.mark_seen("apo_first")
	Lore3D.mark_seen("may_first")
	SaveData.records = {"runs": 3, "wins": 0}
	SaveData.hero3d = "tikbalang"
	Lore3D.story()["last"] = {"won": false, "act": 0, "room": 4, "boss": "kalansay", "hero": "tikbalang"}
	check_eq(Lore3D.fresh_line("apolaki").get("id", ""), "apo_kalansay", "died to the first boss")
	Lore3D.story()["last"] = {"won": false, "act": 1, "room": 2, "boss": "", "hero": "tikbalang"}
	check_eq(Lore3D.fresh_line("apolaki").get("id", ""), "apo_act1", "died in the swamp")
	Lore3D.story()["last"] = {"won": false, "act": 2, "room": 4, "boss": "hari", "hero": "tikbalang"}
	check_eq(Lore3D.fresh_line("mayari").get("id", ""), "may_hari", "Mayari on the King of the Curse")
	SaveData.records = {"runs": 4, "wins": 1}
	Lore3D.add_beat("first_win")
	Lore3D.story()["last"] = {"won": true, "act": 2, "room": 4, "boss": "", "hero": "tikbalang"}
	check_eq(Lore3D.fresh_line("apolaki").get("id", ""), "apo_first_win", "first win is the big milestone")
	Lore3D.mark_seen("apo_first_win")
	check_eq(Lore3D.fresh_line("apolaki").get("id", ""), "apo_win", "then the plain win line")
	Lore3D.mark_seen("apo_win")
	SaveData.hero3d = "sigbin"
	check_eq(Lore3D.fresh_line("apolaki").get("id", ""), "apo_sigbin", "the hero you picked")
	Lore3D.add_beat("first_evo")
	check_eq(Lore3D.fresh_line("apolaki").get("id", ""), "apo_evo", "first evolution beats hero talk")


func test_lines_shown_once_across_visits_and_saves() -> void:
	_fresh()
	SaveData.save_path = "user://test_lore_save.json"
	SaveData.records = {"runs": 20, "wins": 7}
	Lore3D.add_beat("first_win")
	Lore3D.add_beat("first_evo")
	Lore3D.story()["last"] = {"won": true, "act": 2, "room": 4, "boss": "", "hero": "kapre"}
	var said := {}
	for visit in 40:
		Lore3D.spoken_this_visit = {}
		var line := Lore3D.fresh_line("mayari")
		if line.is_empty():
			break
		check(not said.has(line["id"]), "%s said only once" % line["id"])
		said[line["id"]] = true
		Lore3D.speak("mayari")
	check(said.size() >= 8, "many lines over many visits (%d)" % said.size())
	SaveData.save_game()
	SaveData.load_game()
	check(Lore3D.seen("may_win"), "seen lines survive save and load")
	DirAccess.remove_absolute(ProjectSettings.globalize_path(SaveData.save_path))
	SaveData.save_path = "user://test_save.json"


func test_old_save_without_story_loads() -> void:
	_fresh()
	var path := "user://test_old_lore_save.json"
	var file := FileAccess.open(path, FileAccess.WRITE)
	file.store_string(JSON.stringify({"diwa": 12, "records": {"runs": 2, "wins": 0}}))
	file.close()
	SaveData.save_path = path
	SaveData.load_game()
	check_eq(SaveData.diwa, 12, "old save read")
	var s := Lore3D.story()
	check(s["seen"] is Array and s["beats"] is Array and s["last"] is Dictionary, "story defaults filled in")
	check(Lore3D.speak("bathala") != "", "the gods still speak")
	SaveData.save_game()
	SaveData.load_game()
	check(Lore3D.seen("bat_first"), "story saved into the old file")
	DirAccess.remove_absolute(ProjectSettings.globalize_path(path))
	SaveData.save_path = "user://test_save.json"


func test_record_run_saves_beats() -> void:
	_fresh()
	Run3D.start("santelmo", "")
	Run3D.act = 1
	Run3D.room = 4
	Run3D.bosses = 1
	Run3D.evolved = {"kidlat": true}
	Lore3D.record_run(false)
	var last: Dictionary = Lore3D.story()["last"]
	check_eq(last["boss"], "mangkukulam", "died to the act 2 boss")
	check_eq(last["hero"], "santelmo", "hero remembered")
	check(Lore3D.has_beat("first_evo") and Lore3D.has_beat("beat_kalansay") and Lore3D.has_beat("act2"), "beats saved")
	check(not bool(Lore3D.story()["pending_ending"]), "no ending after a loss")
	Lore3D.record_run(true)
	check(Lore3D.has_beat("first_win") and bool(Lore3D.story()["pending_ending"]), "a win queues the ending")
	check_eq(Lore3D.story()["last"]["boss"], "", "a win was not a death to a boss")


func test_boss_lines_vary() -> void:
	for kind in Corrupted3D.BOSSES:
		check(Lore3D.BOSSES.has(kind), "%s has a name card" % kind)
		var first := Lore3D.boss_line(kind, 0, 0)
		check(first != "" and first != Lore3D.boss_line(kind, 1, 0), "%s says something new on a repeat meeting" % kind)
		check(Lore3D.boss_line(kind, 1, 1) == Lore3D.BOSSES[kind]["after_win"], "%s remembers your win" % kind)
		check(Lore3D.BOSSES[kind]["phase"] != "", "%s has a phase line" % kind)
	check_eq(Lore3D.ACT_CARDS.size(), Data3D.ACTS.size(), "an act card per act")
	check_eq(Lore3D.ending(1)["title"], Lore3D.ENDINGS[0]["title"], "first ending")
	check_eq(Lore3D.ending(99)["title"], Lore3D.ENDINGS[-1]["title"], "late wins repeat the epilogue")


func test_boss_intro_never_blocks() -> void:
	_fresh()
	Run3D.start("tikbalang", "")
	Run3D.room_kind = "fight"
	var room: Node = await _load(ROOM3D)
	# Bot / tests (hit-stop off): no card, the plain banner, but the meeting counts.
	Lore3D.boss_intro(room, "kalansay")
	check(room.get_children().filter(func(c: Node) -> bool: return c is StoryCard3D).is_empty(), "no card for the bot")
	check_eq(int(Lore3D.story()["boss_meets"]["kalansay"]), 1, "meeting counted")
	# Real play: a card that fades by itself and never pauses.
	Fx.hitstop_enabled = true
	var line := Lore3D.boss_intro(room, "kalansay")
	check_eq(line, Lore3D.boss_line("kalansay", 1, 0), "repeat meeting line")
	Lore3D.boss_phase(room, "kalansay")
	Lore3D.act_intro(room)
	var cards := room.get_children().filter(func(c: Node) -> bool: return c is StoryCard3D)
	check_eq(cards.size(), 3, "boss, phase and act cards shown")
	check(not tree.paused, "story cards never pause the game")
	for card: StoryCard3D in cards:
		card.duration = 0.1
	await wait_frames(20)
	check(room.get_children().filter(func(c: Node) -> bool: return c is StoryCard3D).is_empty(), "cards free themselves")


func test_hub_statue_talk_and_ending() -> void:
	_fresh()
	SaveData.records = {"runs": 1, "wins": 1}
	Lore3D.story()["pending_ending"] = true
	var hub: Node = await _load(HUB3D)
	check(hub.talk.is_open() and hub.talk.mode == "ending", "a win opens the ending card in the hub")
	check(tree.paused, "the ending card pauses the hub")
	hub.talk.advance()
	hub.talk.advance()
	check(not hub.talk.is_open() and not tree.paused, "ending closes")
	check(not bool(Lore3D.story()["pending_ending"]), "ending shown once")
	hub.hero.global_position = Vector3(-10.0, 0, -0.4)
	await wait_frames(2)
	check_eq(hub.near, "apolaki", "standing at Apolaki's statue")
	hub.open_station("apolaki")
	check(hub.talk.is_open() and hub.talk.speaker == "apolaki", "E opens Apolaki's dialogue")
	hub.talk.advance()
	check(hub.talk.fully_shown(), "first press shows the whole line")
	hub.talk.advance()
	check(not hub.talk.is_open() and not tree.paused, "second press closes it")
	hub.open_station("shrine")
	check(hub.talk.is_open() and hub.talk.speaker == "bathala", "Bathala greets you at the shrine first")
	hub.talk.advance()
	hub.talk.advance()
	check(hub.menu.is_open(), "then the shrine opens")
	hub.menu.close()
	hub.open_station("shrine")
	check(hub.menu.is_open() and not hub.talk.is_open(), "no second greeting this visit")
	hub.menu.close()


func test_every_codex_entry_has_lore() -> void:
	for cat in ["weapons", "relics", "foes", "bosses", "deities"]:
		for e: Dictionary in Meta3D.codex_entries(cat):
			var lore := Lore3D.codex_lore(cat, e["id"])
			check(lore != "", "%s/%s has lore" % [cat, e["id"]])
			check(lore.length() <= 230, "%s/%s lore fits (%d chars)" % [cat, e["id"], lore.length()])
	check(Meta3D.codex_entries("words").size() >= 15, "a glossary of words")
	check(Meta3D.discovered("words", "anak"), "glossary is always open")

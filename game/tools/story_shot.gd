# Author: Karl Bien Madrid
extends Node
## Screenshots of the story layer (Lore3D): a god's dialogue box in the hub,
## Bathala at his shrine, the ending card, the Talaan lore, and in the run the
## act card, a boss name card and the boss's phase line. Uses a throwaway save.
## Run: xvfb-run -a godot --path game --rendering-driver opengl3 --fixed-fps 30 -s res://tools/story_shot_launcher.gd

var hub: Node


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	SaveData.save_path = "user://story_shot_save.json"
	SaveData.reset()
	SaveData.diwa = 90
	SaveData.records = {"runs": 4, "wins": 1}
	SaveData.codex = {"weapons": ["balisong", "kidlat"], "relics": ["mutya", "kampilan"], "foes": ["minion", "nuno"], "bosses": ["kalansay"]}
	Lore3D.story()["pending_ending"] = true
	Lore3D.story()["last"] = {"won": true, "act": 2, "room": 4, "boss": "", "hero": "tikbalang"}
	Lore3D.add_beat("first_win")
	get_tree().change_scene_to_file("res://prototype3d/hub3d.tscn")
	await _frames(20)
	hub = get_tree().current_scene
	await _frames(70)
	await _shot("story_01_ending")
	hub.talk.close()
	hub.hero.global_position = Vector3(-9.6, 0, -0.6)
	await _frames(20)
	await _shot("story_02_hub_markers")
	hub.open_station("apolaki")
	await _frames(90)
	await _shot("story_03_apolaki")
	hub.talk.close()
	hub.hero.global_position = Vector3(9.6, 0, -0.6)
	await _frames(10)
	hub.open_station("mayari")
	await _frames(12)
	await _shot("story_04_mayari_typing")
	await _frames(90)
	await _shot("story_05_mayari")
	hub.talk.close()
	# The longest line any god has, to check it fits the box.
	var longest := ["", ""]
	for who in Lore3D.LINES:
		for l: Dictionary in Lore3D.LINES[who]:
			if String(l["t"]).length() > String(longest[1]).length():
				longest = [who, l["t"]]
	hub.talk._open_talk(longest[0], longest[1], Callable())
	await _frames(120)
	await _shot("story_05b_longest_line")
	hub.talk.close()
	hub.open_station("shrine")
	await _frames(90)
	await _shot("story_06_bathala")
	hub.talk.close()
	hub.menu.close()
	hub.open_station("codex")
	hub.codex._set_tab(3)
	await _frames(6)
	await _shot("story_07_codex_relic")
	hub.codex._set_tab(6)
	await _frames(6)
	await _shot("story_08_codex_gods")
	hub.codex._set_tab(7)
	await _frames(6)
	await _shot("story_09_codex_words")
	hub.codex.close()
	# In the run: act card, boss card, phase line.
	Fx.hitstop_enabled = true
	Run3D.start("kapre", "")
	get_tree().change_scene_to_file("res://prototype3d/proto_room.tscn")
	await _frames(45)
	await _shot("story_10_act_card")
	var room := get_tree().current_scene
	room.hero.max_health = 99999
	room.hero.health = 99999
	Run3D.room_kind = "boss"
	room.boss = room.spawn_enemy("kalansay", false, room.hero.global_position + Vector3(0, 0, -6))
	Lore3D.boss_intro(room, "kalansay")
	await _frames(40)
	await _shot("story_11_boss_card")
	await _frames(150)
	room.banner("%s is enraged!" % room.boss_name(), 2.0)
	Lore3D.boss_phase(room, "kalansay")
	await _frames(25)
	await _shot("story_12_boss_phase")
	get_tree().quit()


func _frames(n: int) -> void:
	for i in n:
		await get_tree().process_frame


func _shot(name: String) -> void:
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png("res://screenshots/%s.png" % name)
	print("saved ", name)

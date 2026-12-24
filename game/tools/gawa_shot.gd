# Author: Karl Bien Madrid
extends Node
## Screenshots of Mga Gawa (achievements) and controller glyphs: the hub with
## gamepad prompts, the Talaan's Mga Gawa page, an unlock toast in a run, the
## level-up cards and the How to play page with glyphs. Throwaway save.
## Run: xvfb-run -a godot --path game --rendering-driver opengl3 --fixed-fps 30 -s res://tools/gawa_shot_launcher.gd


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	SaveData.save_path = "user://gawa_shot_save.json"
	SaveData.reset()
	SaveData.diwa = 120
	SaveData.records = {"runs": 9, "wins": 2}
	SaveData.codex = {"weapons": ["balisong", "kidlat", "sibat"], "foes": ["minion", "rogue"], "bosses": ["kalansay"]}
	SaveData.gawa3d = {"stats": {"kills": 3412, "won_heroes": ["tikbalang", "sigbin"]}}
	for id in ["first_room", "first_boss", "first_evolution", "first_win", "win_tikbalang", "win_sigbin", "flawless_room", "kills_1000", "first_shrine", "heat_3"]:
		Achievements3D._got()[id] = 1766534400
	Gamepad3D.using_pad = true
	get_tree().change_scene_to_file("res://prototype3d/hub3d.tscn")
	await _frames(20)
	var hub := get_tree().current_scene
	hub.hero.global_position = hub.STATIONS["codex"]["pos"] + Vector3(0, 0, 1.6)
	await _frames(20)
	await _shot("gawa_01_hub_pad_prompts")
	hub.codex.open_gawa()
	hub.codex._sel = Achievements3D.LIST.find(Achievements3D.info("kills_10000"))
	hub.codex._page.queue_redraw()
	await _frames(6)
	await _shot("gawa_02_talaan_locked_progress")
	hub.codex._sel = 0
	Gamepad3D.using_pad = false
	hub.codex._page.queue_redraw()
	await _frames(6)
	await _shot("gawa_03_talaan_done_keyboard")
	hub.codex.close()
	# In a run: the move tip with glyphs, then a toast mid-fight.
	Gamepad3D.using_pad = true
	Fx.hitstop_enabled = true
	Run3D.start("santelmo", "")
	get_tree().change_scene_to_file("res://prototype3d/proto_room.tscn")
	await _frames(40)
	var room := get_tree().current_scene
	room.hero.max_health = 99999
	room.hero.health = 99999
	Achievements3D.unlock("rich")
	await _frames(25)
	await _shot("gawa_04_toast_in_run")
	room._level_up(1)
	await _frames(20)
	await _shot("gawa_05_level_up_pad")
	room.menu.close()
	room.pause_menu.open()
	room.pause_menu.show_page("howto")
	await _frames(8)
	await _shot("gawa_06_howto_pad")
	get_tree().quit()


func _frames(n: int) -> void:
	for i in n:
		await get_tree().process_frame


func _shot(name: String) -> void:
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png("res://screenshots/%s.png" % name)
	print("saved ", name)

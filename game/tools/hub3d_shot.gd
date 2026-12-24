# Author: Karl Bien Madrid
extends Node
## Screenshots of Kaluwalhatian (the 3D hub): the overview, each station's
## menu, the codex, and the hero walking. Uses a throwaway save so real
## progress is untouched.
## Run: xvfb-run -a godot --path game --rendering-driver opengl3 --fixed-fps 30 -s res://tools/hub3d_shot_launcher.gd

var hub: Node


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	SaveData.save_path = "user://hub_shot_save.json"
	SaveData.reset()
	SaveData.diwa = 140
	SaveData.levels = {"max_health": 2, "reroll": 1}
	SaveData.records = {"runs": 6, "wins": 1}
	SaveData.codex = {"weapons": ["balisong", "kidlat", "sibat", "apoy"], "boons": ["sunfire", "moonlit"], "foes": ["minion", "rogue", "tiyanak"], "bosses": ["kalansay"], "relics": ["mutya"]}
	get_tree().change_scene_to_file("res://prototype3d/hub3d.tscn")
	await _frames(20)
	hub = get_tree().current_scene
	await _shot("hub_00_overview")
	# Walk toward the shrine.
	for i in 40:
		_set_move(Vector2(-0.8, -0.6))
		await get_tree().process_frame
	_set_move(Vector2.ZERO)
	await _frames(10)
	await _shot("hub_01_walk_shrine")
	hub.open_station("shrine")
	await _frames(12)
	await _shot("hub_02_shrine")
	hub.menu.close()
	hub.open_station("heroes")
	await _frames(12)
	await _shot("hub_03_heroes")
	hub.menu.close()
	hub.open_station("pact")
	await _frames(12)
	await _shot("hub_04_omens")
	hub._open_lagim()
	await _frames(12)
	await _shot("hub_05_lagim")
	hub.menu.close()
	hub.open_station("codex")
	await _frames(8)
	await _shot("hub_06_codex")
	hub.codex.close()
	hub.hero.global_position = Vector3(0, 0, -6.5)
	await _frames(30)
	await _shot("hub_07_gate")
	hub.open_station("gate")
	await _frames(10)
	await _shot("hub_08_gate_menu")
	hub.menu.close()
	hub.hero.global_position = Vector3(6.0, 0, -1.5)
	await _frames(30)
	await _shot("hub_09_altar")
	get_tree().quit()


func _frames(n: int) -> void:
	for i in n:
		await get_tree().process_frame


func _shot(name: String) -> void:
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png("res://screenshots/%s.png" % name)
	print("saved ", name)


func _set_move(dir: Vector2) -> void:
	for pair in [["move_right", dir.x], ["move_left", -dir.x], ["move_down", dir.y], ["move_up", -dir.y]]:
		if pair[1] > 0.1:
			Input.action_press(pair[0], pair[1])
		else:
			Input.action_release(pair[0])

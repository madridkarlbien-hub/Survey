# Author: Karl Bien Madrid
extends Node
## Screenshots of real fights with several heroes, for checking attack effects.
## Run: xvfb-run godot --path game -s res://tools/combat_preview_launcher.gd

const HEROES := ["tikbalang", "kapre", "diwata", "manananggal", "white_lady", "berberoka"]


func _ready() -> void:
	SaveData.save_path = "user://ui_preview_save.json"
	SaveData.reset()
	SaveData.runs = 3
	SaveData.hints_seen = ["move", "dash", "special", "doors"]
	Fx.hitstop_enabled = false
	for hero in HEROES:
		SaveData.unlocked_heroes.append(hero)
		SaveData.selected_hero = hero
		RunState.start_run()
		get_tree().change_scene_to_file("res://scenes/rooms/arena_room.tscn")
		await _frames(10)
		var room := get_tree().current_scene
		var player: Player = room.get_node("Player")
		player.character.max_health = 9999
		player.health = 9999
		for i in 4:
			player.gain_xp(player.xp_to_next_level())
		var menu: LevelUpMenu = room.get_node("LevelUpMenu")
		while menu.visible:
			menu.choose(0)
			await _frames(2)
		for i in 220:
			if menu.visible:
				menu.choose(0)
			await get_tree().process_frame
		await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_png("res://screenshots/fx_%s.png" % hero)
		print("saved ", hero)
		RunState.end_run()
	get_tree().quit()


func _frames(count: int) -> void:
	for i in count:
		await get_tree().process_frame

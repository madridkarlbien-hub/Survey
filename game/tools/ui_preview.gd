# Author: Karl Bien Madrid
extends Node
## Takes screenshots of menus for visual checks: level-up cards, boon cards,
## the store and the HUD. Output: res://screenshots/ui_*.png
## Run: xvfb-run godot --path game -s res://tools/ui_preview_launcher.gd

const OUT := "res://screenshots/"


func _ready() -> void:
	SaveData.save_path = "user://ui_preview_save.json"
	SaveData.reset()
	SaveData.runs = 3
	Fx.hitstop_enabled = false
	RunState.start_run()
	get_tree().change_scene_to_file("res://scenes/rooms/arena_room.tscn")
	await _frames(20)
	var room := get_tree().current_scene
	var player: Player = room.get_node("Player")
	player.add_boon(load("res://data/deities/apolaki.tres").boons[0])
	var menu: LevelUpMenu = room.get_node("LevelUpMenu")
	menu.offer_upgrade()
	await _shot("ui_level_up")
	menu.choose(0)
	await _frames(3)
	menu.offer_boon(load("res://data/deities/anitun_tabu.tres"))
	await _shot("ui_boon_cards")
	menu.choose(0)
	await _frames(3)
	RunState.ginto = 200
	room._stock_shop()
	room._open_menu("Sari-sari Store", room._shop_greeting(), room._shop_options())
	await _shot("ui_store")
	room.choice_menu.close()
	await _frames(30)
	await _shot("ui_hud")
	RunState.end_run()
	get_tree().change_scene_to_file("res://scenes/hub/hub.tscn")
	await _frames(20)
	var hub := get_tree().current_scene
	SaveData.diwa = 70
	hub.get_node("HeroMenu").open()
	await _shot("ui_heroes")
	hub.get_node("HeroMenu").close()
	hub.get_node("ShrineMenu").open()
	await _shot("ui_shrine")
	hub.get_node("ShrineMenu").close()
	await _shot("ui_hub")
	get_tree().quit()


func _frames(count: int) -> void:
	for i in count:
		await get_tree().process_frame


func _shot(name: String) -> void:
	await _frames(40)
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(OUT + name + ".png")
	print("saved ", name)

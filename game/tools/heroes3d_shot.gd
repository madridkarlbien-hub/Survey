# Author: Karl Bien Madrid
extends Node
## Screenshots of the newer heroes (HeroKits3D) in a fight: the main attack,
## then the special. HEROES=diwata,aswang picks which (default both).
## Run: xvfb-run godot --path game -s res://tools/heroes3d_shot_launcher.gd

var room: Node


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	Fx.hitstop_enabled = false
	SaveData.save_path = "user://shot_save.json"
	SaveData.reset()
	SaveData.records = {"runs": 4, "wins": 1, "best_rooms": 6, "best_kills": 20, "best_time": 1500.0}
	SaveData.hints_seen = ["move", "auto", "special", "elite", "boss", "cards", "evolve"]
	var ids := ["diwata", "aswang"]
	if OS.get_environment("HEROES") != "":
		ids = Array(OS.get_environment("HEROES").split(","))
	for id in ids:
		await _shoot_hero(id)
	get_tree().quit()


func _shoot_hero(id: String) -> void:
	Run3D.start(id, "")
	Run3D.room_kind = "fight"
	Run3D.twist = ""
	get_tree().change_scene_to_file("res://prototype3d/proto_room.tscn")
	await _frames(30)
	room = get_tree().current_scene
	room.hero.max_health = 99999
	room.hero.health = 99999
	for i in 8:
		var a := TAU * i / 8.0
		var foe: Node3D = room.spawn_enemy(["warrior", "minion", "rogue"][i % 3], false, room.hero.global_position + Vector3(cos(a), 0, sin(a)) * (3.0 if id == "aswang" else 6.0))
		foe.max_health = 5000
		foe.health = 5000
	for frame in 150:
		await get_tree().process_frame
		if room.menu.is_open():
			room.menu._pick(room.menu._cards[0][1])
		if frame == 70:
			await _shot("hero3d_%s_1_attack" % id)
		if frame == 90:
			while room.menu.is_open():
				room.menu._pick(room.menu._cards[0][1])
				await _frames(2)
			room.hero._start_special()
		if frame == 106:
			await _shot("hero3d_%s_2_special" % id)
		if frame == 145:
			await _shot("hero3d_%s_3_special_late" % id)


func _shot(name: String) -> void:
	await RenderingServer.frame_post_draw
	var dir := OS.get_environment("SHOT_DIR") if OS.get_environment("SHOT_DIR") != "" else "res://screenshots"
	get_viewport().get_texture().get_image().save_png("%s/%s.png" % [dir, name])
	print("saved ", name)


func _frames(count: int) -> void:
	for i in count:
		await get_tree().process_frame

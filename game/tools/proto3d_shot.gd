# Author: Karl Bien Madrid
extends Node
## Plays a slice of the 3D run and saves screenshots: the hero pick, the omen
## pick, a fight with weapons and boons, a level-up, and the doors after a
## room is cleared. Catches errors and lets Claude check the look.
## Run: xvfb-run godot --path game -s res://tools/proto3d_shot_launcher.gd

var room: Node
var _elite: Node3D


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	Fx.hitstop_enabled = false
	# A separate save, so tips show fresh and real progress is untouched.
	SaveData.save_path = "user://shot_save.json"
	SaveData.reset()
	SaveData.records = {"runs": 4, "wins": 1, "best_rooms": 6, "best_kills": 20, "best_time": 1500.0}
	Run3D.end()
	get_tree().change_scene_to_file("res://prototype3d/proto_room.tscn")
	await _frames(12)
	room = get_tree().current_scene
	await _shot("p3d_00_heroes")
	room.menu._pick("sigbin")
	await _frames(8)
	await _shot("p3d_01_omens")
	room.menu._pick(room.menu._cards[0][1])
	await _frames(30)
	room = get_tree().current_scene
	Run3D.weapons = {"balisong": 5, "anito": 3, "bolo": 2, "sumpit": 2}
	Run3D.passives = {"lawak": 2, "liksi": 1}
	Run3D.boons = {"sunfire": true, "stormcall": true}
	Run3D.relics = ["lampara", "diwata"]
	room.hero.recalc()
	room.hero.max_health = 99999
	room.hero.health = 99999
	var started := Time.get_ticks_msec()
	for frame in 330:
		if frame % 50 == 0:
			print("frame ", frame, " t=", (Time.get_ticks_msec() - started) / 1000.0, " enemies=", room.enemies.size(), " kills=", Run3D.kills)
		var angle := frame / 90.0
		_set_move(Vector2(cos(angle), sin(angle)) if frame > 40 and frame < 250 else Vector2.ZERO)
		if frame % 120 == 60:
			Input.action_press("dash")
		elif frame % 120 == 62:
			Input.action_release("dash")
		if frame == 200:
			room.gain_xp(Run3D.xp_needed())
			await _frames(6)
			await _shot("p3d_03_levelup")
			room.menu._pick(room.menu._cards[0][1])
		if frame == 225:
			while room.menu.is_open():
				room.menu._pick(room.menu._cards[0][1])
				await _frames(2)
			await _frames(20)
			await _shot("p3d_05_evolved")
		if frame == 240:
			await _close_menu()
			Run3D.room_kind = "boss"
			room.boss = room.spawn_enemy(Data3D.ACTS[0]["boss"], false, room.hero.global_position + Vector3(0, 0, -6))
			await _frames(25)
			room.boss.health = room.boss.max_health * 0.62
			await _frames(2)
			await _shot("p3d_10_boss_bar")
			room.boss.take_hit(1e9, Vector3.ZERO)
			Run3D.room_kind = "fight"
			room.boss = null
		if frame == 250:
			room.to_spawn = 0
			for e in room.enemies.duplicate():
				e.take_hit(99999, Vector3.ZERO)
		await get_tree().process_frame
		if frame == 45:
			await _shot("p3d_02_fight")
		if frame == 60:
			await _shot("p3d_09_tip")
		if frame == 100:
			await _close_menu()
			# Crits on everything nearby: flash, sparks, corruption splash, numbers.
			for e in room.enemies_near(room.hero.global_position, 9.0, 6):
				if not e.dead and e._state != "spawn":
					room.vfx.enemy_hit(e, randf_range(20, 60), (e.global_position - room.hero.global_position).normalized() * 2.0, "main", true)
			await _frames(2)
			await _shot("p3d_05_hits")
		if frame == 130:
			_elite = room.spawn_enemy("warrior", true, room.hero.global_position + Vector3(3.0, 0, -1.5))
		if frame == 165 and _elite and is_instance_valid(_elite):
			await _close_menu()
			_elite._state = "chase"
			room.damage_enemy(_elite, 999999.0, Vector3.RIGHT, "main")
			await _frames(3)
			await _shot("p3d_06_elite_death")
		if frame == 180:
			await _close_menu()
			room.vfx.level_up(room.hero)
			await _frames(3)
			await _shot("p3d_07_levelup_pillar")
		if frame == 190:
			await _close_menu()
			room.hero.max_health = 200
			room.hero.health = 30
			room.hero.special_meter = 1.0
			await _frames(4)
			await _shot("p3d_08_lowhp_special")
			room.hero.max_health = 99999
			room.hero.health = 99999
		if room.menu.is_open() and frame > 250:
			room.menu._pick(room.menu._cards[0][1])
	await _shot("p3d_04_doors")
	await _screens()
	get_tree().quit()


## The pause pages and the results screen.
func _screens() -> void:
	await _frames(10)
	room.pause_menu.open()
	await _frames(4)
	await _shot("p3d_11_pause")
	# Hover the first build icon for its tooltip.
	var panel: Control = room.pause_menu._build
	panel.warp_mouse(panel._cell_center(0))
	await _frames(4)
	await _shot("p3d_12_pause_tooltip")
	room.pause_menu.show_page("settings")
	await _frames(4)
	await _shot("p3d_13_settings")
	room.pause_menu.show_page("howto")
	await _frames(4)
	await _shot("p3d_14_howto")
	room.pause_menu.close()
	await _frames(2)
	room.hero.max_health = 100
	room.hero.health = 100
	room.give_up()
	await _wait_real(2.6)
	await _frames(30)
	await _shot("p3d_15_results")


func _wait_real(seconds: float) -> void:
	var until := Time.get_ticks_msec() + int(seconds * 1000.0)
	while Time.get_ticks_msec() < until or room.results == null:
		await get_tree().process_frame


func _shot(name: String) -> void:
	await RenderingServer.frame_post_draw
	# SHOT_DIR=/some/folder saves elsewhere (e.g. a 1080p check run).
	var dir := OS.get_environment("SHOT_DIR") if OS.get_environment("SHOT_DIR") != "" else "res://screenshots"
	get_viewport().get_texture().get_image().save_png("%s/%s.png" % [dir, name])
	print("saved ", name, " state=", room.state, " fps=", Engine.get_frames_per_second())


func _set_move(dir: Vector2) -> void:
	for pair in [["move_right", dir.x], ["move_left", -dir.x], ["move_down", dir.y], ["move_up", -dir.y]]:
		if pair[1] > 0.1:
			Input.action_press(pair[0], pair[1])
		else:
			Input.action_release(pair[0])


func _close_menu() -> void:
	while room.menu.is_open():
		room.menu._pick(room.menu._cards[0][1])
		await _frames(2)


func _frames(count: int) -> void:
	for i in count:
		await get_tree().process_frame

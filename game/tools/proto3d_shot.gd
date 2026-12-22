# Author: Karl Bien Madrid
extends Node
## Plays the 3D test room for a while (moving in circles, dashing, using the
## special) and saves screenshots, to check the 3D look and catch errors.
## Run: xvfb-run godot --path game -s res://tools/proto3d_shot_launcher.gd


func _ready() -> void:
	Fx.hitstop_enabled = false
	get_tree().change_scene_to_file("res://prototype3d/proto_room.tscn")
	await _frames(5)
	var room: Node = get_tree().current_scene
	var hero: Hero3D = room.hero
	hero.max_health = 99999
	hero.health = 99999
	var shots := {40: "p3d_01_start", 200: "p3d_02_fight", 330: "p3d_04_special"}
	var started := Time.get_ticks_msec()
	for frame in 340:
		if frame < 12 or frame % 50 == 0: print("frame ", frame, " t=", (Time.get_ticks_msec() - started) / 1000.0)
		var angle := frame / 120.0
		var dir := Vector2(cos(angle), sin(angle))
		_set_move(dir if frame > 60 and frame % 400 < 300 else Vector2.ZERO)
		if frame % 150 == 0:
			Input.action_press("dash")
		elif frame % 150 == 2:
			Input.action_release("dash")
		if frame == 300:
			hero.special_meter = 1.0
			Input.action_press("special")
		if frame == 302:
			Input.action_release("special")
		await get_tree().process_frame
		if shots.has(frame):
			await RenderingServer.frame_post_draw
			get_viewport().get_texture().get_image().save_png("res://screenshots/%s.png" % shots[frame])
			print("saved ", shots[frame], " enemies=", room.enemies.size(), " kills=", hero.kills, " level=", hero.level, " fps=", Engine.get_frames_per_second())
	get_tree().quit()


func _set_move(dir: Vector2) -> void:
	for pair in [["move_right", dir.x], ["move_left", -dir.x], ["move_down", dir.y], ["move_up", -dir.y]]:
		if pair[1] > 0.1:
			Input.action_press(pair[0], pair[1])
		else:
			Input.action_release(pair[0])


func _frames(count: int) -> void:
	for i in count:
		await get_tree().process_frame

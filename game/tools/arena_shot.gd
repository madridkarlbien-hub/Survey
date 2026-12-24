# Author: Karl Bien Madrid
extends Node
## Screenshots of every room layout (level design check): one from the
## gameplay camera near the start and one bird's-eye overview per layout.
## Env: SHOT_LAYOUTS=act:layout,... (default: all), SHOT_OVERVIEW=0 to skip.
## Run: xvfb-run -a godot --path game --rendering-driver opengl3 -s res://tools/arena_shot_launcher.gd

const ALL := ["0:clearing", "0:ruins", "0:stream", "0:grove", "1:bog", "1:stream", "2:cliffs", "2:ruins"]


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	Fx.hitstop_enabled = false
	var list: Array = ALL
	if OS.get_environment("SHOT_LAYOUTS") != "":
		list = OS.get_environment("SHOT_LAYOUTS").split(",")
	var overview := OS.get_environment("SHOT_OVERVIEW") != "0"
	for entry: String in list:
		var parts := entry.split(":")
		Run3D.start("sigbin", "")
		Run3D.act = int(parts[0])
		Run3D.room = 1
		Run3D.room_kind = "fight"
		Run3D.twist = ""
		Arena3D.force_layout = parts[1]
		get_tree().change_scene_to_file("res://prototype3d/proto_room.tscn")
		await _frames(4)
		var room: Node = get_tree().current_scene
		room.hero.max_health = 99999
		room.hero.health = 99999
		room.hero.global_position = room.world.hero_start() + Vector3(0, 0, -8)
		await _frames(14)
		await _shot("arena_%s_%s" % [parts[0], parts[1]])
		if overview:
			var cam := Camera3D.new()
			cam.fov = 50.0
			room.add_child(cam)
			var r: float = room.world.ARENA_RADIUS
			cam.look_at_from_position(Vector3(0, r * 2.3, r * 1.0), Vector3(0, 0, -2), Vector3.UP)
			cam.current = true
			room.frozen = true
			await _frames(3)
			await _shot("arena_%s_%s_top" % [parts[0], parts[1]])
	Arena3D.force_layout = ""
	get_tree().quit()


func _shot(file: String) -> void:
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png("res://screenshots/%s.png" % file)
	print("saved ", file)


func _frames(count: int) -> void:
	for i in count:
		await get_tree().process_frame

# Author: Karl Bien Madrid
extends Node
## Screenshots of the foes and their telegraphs: a lineup of every new kind
## (with a golden champion and its affix label), their windups (charge
## strip, bomber ring, burrower ring, healer ring), and each boss before and
## after its phase change.
## Run: xvfb-run -a -s "-screen 0 1280x720x24" godot --path game --rendering-driver opengl3 --audio-driver Dummy -s res://tools/foes3d_shot_launcher.gd

var room: Node


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	Fx.hitstop_enabled = false
	await _room(1, "fight")
	room.hero.attack_damage = 0.0
	var at: Vector3 = room.hero.global_position
	var kinds := ["tiyanak", "kabayo", "liyab", "bungisngis", "mambabarang", "nuno"]
	for i in kinds.size():
		var foe: Corrupted3D = room.spawn_enemy(kinds[i], false, at + Vector3(-7.5 + i * 3.0, 0, -5.0))
		foe.set_process(false)
	var champ: Corrupted3D = room.spawn_enemy("warrior", true, at + Vector3(0, 0, 4.5))
	champ.set_process(false)
	await _frames(30)
	await _shot("foes_00_lineup")
	room.queue_free()
	# Windups: let them come at the hero.
	await _room(2, "fight")
	room.hero.attack_damage = 0.0
	at = room.hero.global_position
	for k in ["kabayo", "liyab", "nuno", "mambabarang", "warrior", "bungisngis"]:
		room.spawn_enemy(k, false, at + Vector3(randf_range(-7, 7), 0, randf_range(-7, -3)))
	for i in 6:
		await _frames(25)
		await _shot("foes_%02d_fight" % (i + 1))
	room.queue_free()
	for act in 3:
		await _room(act, "boss")
		await _frames(120)
		var boss: Corrupted3D = room.boss
		var options: Array = Corrupted3D.PATTERNS[boss.kind][0]
		boss._state = "chase"
		boss._pattern = options.size() - 4
		boss._begin_pattern(3.0)
		await _frames(int(boss._wind * 30.0))
		await _shot("foes_boss%d_a_%s" % [act + 1, boss.get_meta("move")])
		boss.health = boss.max_health * 0.49
		await _frames(10)
		await _shot("foes_boss%d_b_phase" % (act + 1))
		await _frames(60)
		boss._state = "chase"
		var moves: Array = Corrupted3D.PATTERNS[boss.kind][1]
		boss._pattern = 1
		boss._begin_pattern(3.0)
		await _frames(int(boss._wind * 30.0))
		await _shot("foes_boss%d_c_%s" % [act + 1, boss.get_meta("move")])
		room.queue_free()
	get_tree().quit()


func _room(act: int, kind: String) -> void:
	Run3D.start("kapre", "")
	Run3D.act = act
	Run3D.room = 2
	Run3D.room_kind = kind
	Run3D.twist = ""
	get_tree().change_scene_to_file("res://prototype3d/proto_room.tscn")
	await _frames(15)
	room = get_tree().current_scene
	room.to_spawn = 0
	room.hero.max_health = 99999
	room.hero.health = 99999


func _shot(name: String) -> void:
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png("res://screenshots/%s.png" % name)
	print("saved ", name)


func _frames(count: int) -> void:
	for i in count:
		await get_tree().process_frame

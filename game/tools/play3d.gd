# Author: Karl Bien Madrid
extends Node
## A bot that plays whole 3D runs headless (unbeatable hero, random picks,
## walks through random doors) to catch errors and rooms that never end.
## Rooms still fighting after 45 s are force-cleared and reported as slow.
## Run: godot --headless --path game --fixed-fps 60 -s res://tools/play3d_launcher.gd

var runs := 2
var problems: Array[String] = []


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	Fx.hitstop_enabled = false
	var heroes := Data3D.HEROES.keys()
	var omens := Data3D.OMENS.keys()
	for r in runs:
		Run3D.start(heroes[r % heroes.size()], omens[(r * 3) % omens.size()])
		print("RUN %d: %s, omen %s" % [r + 1, Run3D.hero_id, Run3D.omen])
		get_tree().change_scene_to_file("res://prototype3d/proto_room.tscn")
		await _play_run()
	print("PROBLEMS: %d" % problems.size())
	for p in problems:
		print("  - ", p)
	get_tree().quit(1 if not problems.is_empty() else 0)


func _play_run() -> void:
	var last_key := ""
	var room_time := 0.0
	var reward_time := 0.0
	var total := 0.0
	while total < 1500.0:
		await get_tree().process_frame
		total += 1.0 / 60.0
		var room: Node = get_tree().current_scene
		if room == null or not room.has_method("gain_xp") or room.hero == null:
			continue
		var key := "%d-%d-%s" % [Run3D.act, Run3D.room, room.get_instance_id()]
		if key != last_key:
			if last_key != "":
				print("  room done in %.0f s" % room_time)
			last_key = key
			room_time = 0.0
			print(" act %d room %d: %s reward=%s twist=%s  lvl %d" % [Run3D.act + 1, Run3D.room + 1, Run3D.room_kind, Run3D.reward, Run3D.twist, Run3D.level])
		room_time += 1.0 / 60.0
		reward_time = reward_time + 1.0 / 60.0 if room.state == "reward" and not room.menu.is_open() else 0.0
		room.hero.health = room.hero.max_health
		if room.state == "won" or (not Run3D.active and room.state != "leaving"):
			print("  run over: won=%s kills=%d time=%d" % [Run3D.won, Run3D.kills, int(Run3D.time)])
			if room.menu.is_open():
				room.menu.close()
			return
		if room.menu.is_open():
			if Run3D.room_kind == "store" and room.state == "reward" and room.menu._title.text == "Sari-sari Store":
				for c in room.menu._cards:
					if not (c[0] as ChoiceCard).disabled:
						room.menu._pick(c[1])
						break
				room.menu.close()
				room._open_doors()
			elif not room.menu._cards.is_empty():
				var open: Array = room.menu._cards.filter(func(c: Array) -> bool: return not (c[0] as ChoiceCard).disabled)
				if not open.is_empty():
					room.menu._pick(open[randi() % open.size()][1])
			continue
		if room.state == "fight" and room_time > 45.0:
			problems.append("act %d room %d (%s, twist %s) still fighting after 45 s" % [Run3D.act + 1, Run3D.room + 1, Run3D.room_kind, Run3D.twist])
			room.to_spawn = 0
			room.survive_left = 0.0
			if room.boss:
				room.boss.take_hit(1e9, Vector3.ZERO)
			for e in room.enemies.duplicate():
				e.take_hit(1e9, Vector3.ZERO)
		if room.state == "reward" and reward_time > 10.0:
			problems.append("act %d room %d stuck on its reward" % [Run3D.act + 1, Run3D.room + 1])
			room._open_doors()
		if room.state == "doors" and not room.doors.is_empty():
			var d: Array = room.doors[randi() % room.doors.size()]
			room.hero.global_position = d[1] + Vector3(0, 0, 0.6)
	problems.append("run did not finish in time")

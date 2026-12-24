# Author: Karl Bien Madrid
extends Node
## A bot that plays whole 3D runs headless, to catch errors, stuck rooms and
## to measure balance. It moves like a cautious player: keeps away from foes,
## steps sideways from shots, dashes out of red telegraphs, grabs XP, and
## melee heroes step in to hit. Reads Corrupted3D.live_dangers() to step out of
## ground rings and charge strips. Picks cards at random (a pessimistic player).
## Picks a random omen (or none), prefers store / spring / chaos doors now and
## then, and walks to jars, shrines and chests when it is safe. Engine and
## script errors count as problems.
## Env: BOT_RUNS (default 4), BOT_HERO (one hero id), BOT_MORTAL=1 (the hero
## can die; otherwise unbeatable), BOT_SEED, BOT_OMEN (one omen id, or "none").
## Run: godot --headless --path game --fixed-fps 60 -s res://tools/play3d_launcher.gd

const ROOM_LIMIT := 100.0

var runs := 4
var mortal := false
var problems: Array[String] = []
var results: Array[String] = []
var errors: Array[String] = []
var _logger: Logger
var _poi_time := 0.0
var _last_kind := ""
var _last_act := 0


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	Fx.hitstop_enabled = false
	_logger = load("res://tools/bot_logger.gd").new()
	OS.add_logger(_logger)
	runs = int(OS.get_environment("BOT_RUNS")) if OS.get_environment("BOT_RUNS") != "" else 4
	mortal = OS.get_environment("BOT_MORTAL") == "1"
	# A throwaway save with no shrine ranks, so bot numbers are a clean
	# baseline and real progress is never touched.
	SaveData.save_path = "user://bot_save.json"
	SaveData.reset()
	if OS.get_environment("BOT_SEED") != "":
		seed(int(OS.get_environment("BOT_SEED")))
	var heroes: Array = Data3D.HEROES.keys()
	if OS.get_environment("BOT_HERO") != "":
		heroes = [OS.get_environment("BOT_HERO")]
	for r in runs:
		var hero: String = heroes[r % heroes.size()]
		var omen := _pick_omen()
		SaveData.reset()
		Run3D.start(hero, omen)
		print("RUN %d: %s, omen %s (%s)" % [r + 1, hero, omen if omen != "" else "none", "mortal" if mortal else "unbeatable"])
		get_tree().change_scene_to_file("res://prototype3d/proto_room.tscn")
		await _play_run()
	OS.remove_logger(_logger)
	for e in errors:
		problems.append("engine error: " + e)
	print("RESULTS")
	for line in results:
		print("  ", line)
	print("PROBLEMS: %d" % problems.size())
	for p in problems:
		print("  - ", p)
	get_tree().quit(1 if not problems.is_empty() else 0)


func _pick_omen() -> String:
	var forced := OS.get_environment("BOT_OMEN")
	if forced != "":
		return "" if forced == "none" else forced
	var keys: Array = Data3D.OMENS.keys()
	keys.append("")
	return keys[randi() % keys.size()]


func _play_run() -> void:
	var last_key := ""
	var room_time := 0.0
	var fight_time := 0.0 # seconds in the "fight" state only (for balance stats)
	var reward_time := 0.0
	var room_start_hp := 0.0
	var total := 0.0
	var last_level := 1
	var level_times: Array[float] = []
	while total < 2400.0:
		await get_tree().process_frame
		total += 1.0 / 60.0
		for e in _logger.take():
			print("    ERROR seen: ", e)
			errors.append("act %d room %d: %s" % [Run3D.act + 1, Run3D.room + 1, e])
		var room: Node = get_tree().current_scene
		if room == null or not room.has_method("gain_xp") or room.hero == null:
			continue
		var hero: Hero3D = room.hero
		if Run3D.level != last_level:
			last_level = Run3D.level
			level_times.append(Run3D.time)
		var key := "%d-%d-%s" % [Run3D.act, Run3D.room, room.get_instance_id()]
		if key != last_key:
			if last_key != "":
				print("    %.0f s, HP lost %.0f, now %d/%d" % [room_time, room_start_hp - hero.health, hero.health, hero.max_health])
				print("STAT room %s %s %d %.1f %.0f %d %s" % [Run3D.hero_id, _last_kind, _last_act, fight_time, room_start_hp - hero.health, Run3D.level, ",".join(Run3D.evolved.keys())])
			last_key = key
			_last_kind = Run3D.room_kind
			_last_act = Run3D.act + 1
			room_time = 0.0
			fight_time = 0.0
			room_start_hp = hero.health
			print("  act %d room %d: %s (%s), reward %s, twist %s, level %d, nodes %d" % [Run3D.act + 1, Run3D.room + 1, Run3D.room_kind, room.world.layout_name(), Run3D.reward, Run3D.twist, Run3D.level, int(Performance.get_monitor(Performance.OBJECT_NODE_COUNT))])
		room_time += 1.0 / 60.0
		if room.state == "fight":
			fight_time += 1.0 / 60.0
		if not mortal:
			hero.health = hero.max_health
		if room.state in ["won", "dead"] or (not Run3D.active and room.state != "leaving"):
			if room.state == "dead" or room.menu.is_open() or room.state == "won":
				var outcome := "WON" if Run3D.won else "died act %d room %d (%s)" % [Run3D.act + 1, Run3D.room + 1, Run3D.room_kind]
				results.append("%s: %s, %d:%02d, level %d, %d kills, %d diwa" % [Run3D.hero_id, outcome, int(Run3D.time) / 60, int(Run3D.time) % 60, Run3D.level, Run3D.kills, Run3D.diwa_earned()])
				print("  ", results[-1])
				print("STAT run %s %s %.0f %d %s" % [Run3D.hero_id, "win" if Run3D.won else "die_a%d_r%d_%s" % [Run3D.act + 1, Run3D.room + 1, Run3D.room_kind], Run3D.time, Run3D.level, ",".join(level_times.map(func(t: float) -> String: return "%.0f" % t))])
				print("STAT evo %s %s" % [Run3D.hero_id, ",".join(Run3D.evolved.keys())])
				print("STAT room %s %s %d %.1f %.0f %d %s" % [Run3D.hero_id, _last_kind, _last_act, fight_time, room_start_hp - hero.health, Run3D.level, ",".join(Run3D.evolved.keys())])
				_release_all()
				if room.menu.is_open():
					room.menu.close()
				return
			continue
		if room.menu.is_open():
			_release_all()
			_handle_menu(room)
			continue
		reward_time = reward_time + 1.0 / 60.0 if room.state == "reward" else 0.0
		if room.state == "fight":
			_steer(room, hero)
			if fight_time > ROOM_LIMIT:
				var far := 0.0
				var who: Array[String] = []
				for e: Corrupted3D in room.enemies:
					var d := e.global_position.distance_to(hero.global_position)
					far = maxf(far, d)
					if who.size() < 6:
						who.append("%s %s %.0f m %d/%d hp" % [e.kind, e._state, d, e.health, e.max_health])
				problems.append("act %d room %d (%s, %s, twist %s) still fighting after %d s (%d foes left, farthest %.0f m: %s)" % [Run3D.act + 1, Run3D.room + 1, Run3D.room_kind, room.world.layout_name(), Run3D.twist, int(ROOM_LIMIT), room.enemies.size() + room.to_spawn, far, ", ".join(who)])
				room.to_spawn = 0
				room.survive_left = 0.0
				if room.boss:
					room.boss.take_hit(1e9, Vector3.ZERO)
				for e in room.enemies.duplicate():
					e.take_hit(1e9, Vector3.ZERO)
		else:
			_release_all()
		if room.state == "reward" and reward_time > 10.0:
			problems.append("act %d room %d stuck on its reward" % [Run3D.act + 1, Run3D.room + 1])
			room._open_doors()
		if room.state == "doors" and not room.doors.is_empty():
			_poi_time += 1.0 / 60.0
			var spot := _nearest_poi(room, hero)
			if spot != Vector3.INF and _poi_time < 25.0:
				_walk_to(room, hero, spot)
				continue
			_release_all()
			_poi_time = 0.0
			hero.global_position = _choose_door(room)[1] + Vector3(0, 0, 0.6)
	problems.append("run did not finish in time")


## Most of the time a random door; now and then the store, spring or chaos
## gate on purpose, so those rooms are tested often.
func _choose_door(room: Node) -> Array:
	var special: Array = room.doors.filter(func(d: Array) -> bool: return d[0]["reward"] in ["store", "spring", "chaos"])
	if not special.is_empty() and randf() < 0.6:
		return special[randi() % special.size()]
	return room.doors[randi() % room.doors.size()]


## The closest unused jar, shrine or chest (INF when none).
func _nearest_poi(room: Node, hero: Hero3D) -> Vector3:
	var points: Poi3D = room.world.points
	if points == null:
		return Vector3.INF
	var best := Vector3.INF
	for item: Dictionary in points.markers():
		var at: Vector3 = item["at"]
		if best == Vector3.INF or at.distance_to(hero.global_position) < best.distance_to(hero.global_position):
			best = at
	return best


func _walk_to(room: Node, hero: Hero3D, spot: Vector3) -> void:
	var to := spot - hero.global_position
	to.y = 0.0
	var dir: Vector3 = room.world.steer(hero.global_position, to.normalized(), hero.radius)
	_set_move(Vector2(dir.x, dir.z).normalized())


func _handle_menu(room: Node) -> void:
	var menu: CardMenu3D = room.menu
	if menu._title.text == "Sari-sari Store":
		for c in menu._cards:
			if not (c[0] as ChoiceCard).disabled:
				menu._pick(c[1])
				return
		menu.close()
		room._open_doors()
		return
	var open: Array = menu._cards.filter(func(c: Array) -> bool: return not (c[0] as ChoiceCard).disabled)
	if not open.is_empty():
		menu._pick(open[randi() % open.size()][1])
	elif menu._title.text == "Paused":
		menu.close()


## Move like a careful player.
func _steer(room: Node, hero: Hero3D) -> void:
	var at := hero.global_position
	var melee: bool = hero.data["attack"] in ["slam", "slash", "cleave", "claw"]
	var push := Vector3.ZERO
	var danger := false
	var nearest: Corrupted3D = null
	var nearest_d := 99.0
	for e: Corrupted3D in room.enemies:
		if e.dead:
			continue
		var gap := at - e.global_position
		gap.y = 0.0
		var d := maxf(gap.length(), 0.1)
		if d < nearest_d:
			nearest_d = d
			nearest = e
		var keep := 5.0 if not melee else 2.2 + e.radius
		if e.boss:
			keep = 6.5 if not melee or e._state != "chase" else e.radius + 1.6
		if d < keep:
			push += gap / d * (keep - d) * (2.0 if e.boss else 1.0)
		if e._state in ["windup", "lunge_wind", "boss", "lunge", "fuse", "phase"] and d < e.radius + 5.5:
			danger = true
			push += gap / d * 3.0
	# Ground warnings (rings and strips) the foes put down: step out of them.
	for z: Dictionary in Corrupted3D.live_dangers():
		if z.has("dir"):
			var dir: Vector3 = z["dir"]
			var rel: Vector3 = at - z["from"]
			rel.y = 0.0
			var along := rel.dot(dir)
			var off := rel - dir * along
			if along > -1.0 and along < float(z["len"]) + 1.0 and off.length() < float(z["w"]) + 1.2:
				var side := off.normalized() if off.length() > 0.05 else Vector3(-dir.z, 0, dir.x)
				push += side * 3.5
				danger = danger or off.length() < float(z["w"]) + 0.5
		else:
			var center: Vector3 = z["at"] if z.has("at") else (z["owner"] as Node3D).global_position
			var gap2: Vector3 = at - center
			gap2.y = 0.0
			var r: float = z["r"]
			if gap2.length() < r + 1.2:
				push += (gap2.normalized() if gap2.length() > 0.05 else Vector3.RIGHT) * 3.0
				danger = danger or gap2.length() < r * 0.8
	for shot in room._shots:
		if not shot[3]:
			continue
		var node: Node3D = shot[0]
		var gap: Vector3 = at - node.position
		gap.y = 0.0
		if gap.length() < 3.0:
			var vel: Vector3 = shot[1]
			var side := Vector3(-vel.z, 0, vel.x).normalized()
			push += side * signf(side.dot(gap) + 0.001) * 2.5
			if gap.length() < 1.2:
				danger = true
	for pool in room._pools:
		var gap: Vector3 = at - pool[0]
		gap.y = 0.0
		if gap.length() < pool[1] + 1.0:
			push += gap.normalized() * 2.0
	if melee and nearest and nearest_d > 2.6 and hero.health > hero.max_health * 0.35 and (not nearest.boss or nearest._state == "chase"):
		push += (nearest.global_position - at).normalized() * 0.8
	for wisp: Node3D in room._wisps:
		var gap: Vector3 = wisp.position - at
		gap.y = 0.0
		if gap.length() < 7.0 and push.length() < 1.0:
			push += gap.normalized() * 0.6
			break
	if push.length() < 0.4 and not danger and nearest_d > 6.0:
		var poi := _nearest_poi(room, hero)
		if poi != Vector3.INF and poi.distance_to(at) < 14.0:
			push += (poi - at).normalized() * 0.7
	var flat := Vector2(at.x, at.z)
	var limit: float = room.world.ARENA_RADIUS - 3.0
	if flat.length() > limit:
		push += Vector3(-at.x, 0, -at.z).normalized() * (flat.length() - limit)
	if push.length() < 0.15:
		push = Vector3(cos(Time.get_ticks_msec() * 0.0007), 0, sin(Time.get_ticks_msec() * 0.0007)) * 0.3
	# Walk around walls, water and rocks instead of pushing into them.
	push = room.world.steer(at, push, hero.radius) * push.length()
	var dir := Vector2(push.x, push.z).normalized()
	_set_move(dir)
	if danger and hero.dash_charges > 0:
		Input.action_press("dash")
	else:
		Input.action_release("dash")
	if hero.special_meter >= 1.0 and (room.enemies.size() >= 6 or (room.boss and nearest_d < 8.0)):
		Input.action_press("special")
	else:
		Input.action_release("special")


func _set_move(dir: Vector2) -> void:
	for pair in [["move_right", dir.x], ["move_left", -dir.x], ["move_down", dir.y], ["move_up", -dir.y]]:
		if pair[1] > 0.2:
			Input.action_press(pair[0], minf(1.0, pair[1] * 1.5))
		else:
			Input.action_release(pair[0])


func _release_all() -> void:
	for a in ["move_right", "move_left", "move_down", "move_up", "dash", "special"]:
		Input.action_release(a)

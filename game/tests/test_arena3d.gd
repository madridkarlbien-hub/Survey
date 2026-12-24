# Author: Karl Bien Madrid
extends TestCase
## Level design of the 3D run: rooms are big, every layout builds with
## blockers on layer 1, spawns still appear near the hero, actors stay out of
## walls and water, foes steer around walls, jars and chests pay out, and the
## camera never leaves the clearing.

const SCENE := "res://prototype3d/proto_room.tscn"


func _make(kind := "fight", layout := "", act := 0) -> Node:
	Run3D.start("tikbalang", "")
	Run3D.act = act
	Run3D.room_kind = kind
	Run3D.reward = "ginto"
	Run3D.twist = ""
	Arena3D.force_layout = layout
	var room: Node = load(SCENE).instantiate()
	tree.root.add_child(room)
	_room = room
	Arena3D.force_layout = ""
	await wait_frames(2)
	room.hero.max_health = 1_000_000
	room.hero.health = 1_000_000
	return room



func _done(room: Node) -> void:
	room.queue_free()
	await wait_frames(2)


func test_combat_rooms_are_much_bigger() -> void:
	var room := await _make("fight")
	check(room.world.ARENA_RADIUS >= 29.0, "fight rooms are about twice the old 17 m radius (got %.1f)" % room.world.ARENA_RADIUS)
	check(room.world.hero_start().z > 10.0, "the hero starts at the south end, the doors are far north")
	await _done(room)


func test_every_layout_builds_with_blockers() -> void:
	var layouts := [[0, "clearing"], [0, "ruins"], [0, "stream"], [0, "grove"], [1, "bog"], [2, "cliffs"]]
	for entry in layouts:
		var room := await _make("fight", entry[1], entry[0])
		var world: Arena3D = room.world
		check_eq(world.layout, entry[1], "layout forced")
		check(not world.obstacles.is_empty() or not world.walls.is_empty(), "%s has obstacles" % entry[1])
		var bodies := world.find_children("*", "StaticBody3D", false, false)
		check(bodies.size() == 1 and (bodies[0] as StaticBody3D).collision_layer == 1, "%s blockers are on layer 1" % entry[1])
		check(world.walkable(world.hero_start(), 0.5), "%s: the start is clear" % entry[1])
		check(world.points != null and not world.points.items.is_empty(), "%s has things to find" % entry[1])
		if entry[1] == "stream":
			check(world.gaps.size() >= 1, "the stream can be crossed")
		await _done(room)


func test_spawns_stay_near_the_hero() -> void:
	var room := await _make("fight", "clearing")
	room.to_spawn = 0
	var far := 0
	for i in 30:
		var foe: Corrupted3D = room.spawn_enemy("minion")
		var d: float = foe.global_position.distance_to(room.hero.global_position)
		if d > 11.5:
			far += 1
	check_eq(far, 0, "every spawn appears within about 11 m of the hero")
	await _done(room)


func test_actors_stay_out_of_walls_and_water() -> void:
	var room := await _make("fight", "stream")
	var world: Arena3D = room.world
	var bad := 0
	for i in 300:
		var p := Vector3(randf_range(-30, 30), 0, randf_range(-30, 30))
		var q := world.keep_inside(p, 0.5)
		var at_crossing := false
		for g in world.gaps:
			if absf(q.x - g) < 3.0:
				at_crossing = true
		if not at_crossing and world.stream_dist(q) < Arena3D.STREAM_HALF + 0.45:
			bad += 1
	check_eq(bad, 0, "keep_inside pushes actors out of the stream")
	await _done(room)


func test_foes_walk_around_a_wall() -> void:
	var room := await _make("fight", "clearing")
	var world: Arena3D = room.world
	world.walls.append([Vector3(-3, 0, 0), Vector3(3, 0, 0), 0.5, 0.0])
	var at := Vector3(0.3, 0, 3.0)
	var goal := Vector3(0, 0, -3.0)
	for i in 600:
		var dir := world.steer(at, goal - at, 0.5)
		at = world.keep_inside(at + dir * 0.05, 0.5)
		if at.distance_to(goal) < 0.6:
			break
	check(at.distance_to(goal) < 0.6, "a foe gets around the wall to the hero (ended at %s)" % at)
	await _done(room)


func test_jars_and_chests_pay_out() -> void:
	var room := await _make("fight", "ruins")
	var points: Poi3D = room.world.points
	var jar: Dictionary = {}
	for item: Dictionary in points.items:
		if item["kind"] == "jar":
			jar = item
			break
	check(not jar.is_empty(), "the room has jars")
	var before := Run3D.xp + Run3D.ginto + Run3D.level * 1000
	room.to_spawn = 0
	room.hero.global_position = jar["at"]
	await wait_frames(60)
	check(jar["used"], "walking into a jar breaks it")
	check(Run3D.xp + Run3D.ginto + Run3D.level * 1000 > before, "a broken jar drops XP or ginto")
	points._chest(room.world.free_spot(RandomNumberGenerator.new(), 8.0, 25.0, 0.9))
	var chest: Dictionary = points.items[-1]
	var ginto := Run3D.ginto
	room.hero.global_position = chest["at"] + Vector3(0, 0, 1.0)
	await wait_frames(60)
	check(chest["used"], "walking up to the chest opens it")
	check(Run3D.ginto >= ginto + 5 * 5, "the chest spills ginto (%d -> %d)" % [ginto, Run3D.ginto])
	await _done(room)


func test_camera_stays_over_the_clearing() -> void:
	var room := await _make("fight", "clearing")
	room.hero.global_position = Vector3(0, 0, room.world.ARENA_RADIUS - 0.5)
	await wait_frames(90)
	var cam: Camera3D = room.camera()
	var focus := Vector2(cam.global_position.x, cam.global_position.z - 14.0)
	check(focus.length() <= room.world.ARENA_RADIUS - 6.5, "the camera stops short of the edge (focus %.1f m out)" % focus.length())
	await _done(room)


func test_lost_foes_regroup_near_the_hero() -> void:
	var room := await _make("fight", "clearing")
	room.to_spawn = 0
	var foe: Corrupted3D = room.spawn_enemy("minion", false, room.hero.global_position + Vector3(0, 0, -25))
	foe.global_position = room.hero.global_position + Vector3(0, 0, -25)
	var moved := 0
	for i in 300:
		moved += room.world.regroup([foe], room.hero.global_position, 1.0 / 60.0)
	check(moved == 1, "a foe lost far away rises again near the hero")
	check(foe.global_position.distance_to(room.hero.global_position) < 11.0, "it comes back within 11 m")
	await _done(room)

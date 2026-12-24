# Author: Karl Bien Madrid
extends TestCase
## 3D combat effects: hits, deaths, pickups and level-ups make effects
## without growing the node count (pooled), damage numbers are capped, and
## slow-mo never leaves the game slowed down.

const SCENE := "res://prototype3d/proto_room.tscn"


func _start() -> Node:
	Run3D.start("tikbalang", "")
	Run3D.room_kind = "fight"
	Run3D.reward = "ginto"
	Run3D.twist = ""
	var room: Node = load(SCENE).instantiate()
	tree.root.add_child(room)
	_room = room
	await wait_frames(3)
	room.hero.max_health = 1_000_000
	room.hero.health = 1_000_000
	return room


func test_hits_and_deaths_do_not_leak_nodes() -> void:
	var room := await _start()
	check(room.vfx != null, "the room has its effects node")
	room.to_spawn = 0
	var foe: Corrupted3D = room.spawn_enemy("minion")
	await wait_frames(130) # let it climb out of the ground
	var before: int = room.vfx.get_child_count()
	for i in 60:
		room.vfx.enemy_hit(foe, 3.0, Vector3.RIGHT, "main", i % 5 == 0)
		room.vfx.number(foe.global_position, 7, Color.WHITE, false)
		await wait_frames(1)
	check(room.vfx.get_child_count() == before, "hits reuse pooled effects (%d -> %d)" % [before, room.vfx.get_child_count()])
	var visible_labels := 0
	for child in room.vfx.get_children():
		if child is Label3D and child.visible:
			visible_labels += 1
	check(visible_labels <= VFX3D.MAX_LABELS, "damage numbers are capped")
	room.damage_enemy(foe, 99999.0, Vector3.ZERO, "main")
	await wait_frames(150)
	check(room.vfx.get_child_count() == before, "death effects clean up (%d -> %d)" % [before, room.vfx.get_child_count()])
	room.queue_free()
	await wait_frames(2)


func test_pickups_fly_and_collect() -> void:
	var room := await _start()
	room.to_spawn = 0
	room._drop(room.hero.global_position + Vector3(1, 0, 0), true)
	room._drop(room.hero.global_position + Vector3(-1, 0, 0), false)
	var gold := Run3D.ginto
	await wait_frames(60)
	check(room._coins.is_empty() and room._wisps.is_empty(), "pickups near the hero are collected")
	check(Run3D.ginto > gold, "ginto was added")
	room.queue_free()
	await wait_frames(2)


func test_level_up_and_dash_effects() -> void:
	var room := await _start()
	room.to_spawn = 0
	var before: int = room.vfx.get_child_count()
	room.vfx.level_up(room.hero)
	room.vfx.dash(room.hero.global_position)
	await wait_frames(2)
	room.vfx.dash(room.hero.global_position)
	await wait_frames(150)
	check(room.vfx.get_child_count() == before, "pillar and afterimages are freed (%d -> %d)" % [before, room.vfx.get_child_count()])
	room.queue_free()
	await wait_frames(2)


func test_slowmo_restores_time() -> void:
	var room := await _start()
	Fx.hitstop_enabled = true
	room.vfx.slowmo(0.3, 0.2)
	await tree.create_timer(0.5, true, false, true).timeout
	await wait_frames(2)
	check(is_equal_approx(Engine.time_scale, 1.0), "slow-mo ends at full speed (%f)" % Engine.time_scale)
	room.vfx.slowmo(0.3, 5.0)
	room.queue_free()
	await wait_frames(2)
	check(is_equal_approx(Engine.time_scale, 1.0), "leaving the room restores full speed")
	Fx.hitstop_enabled = false
